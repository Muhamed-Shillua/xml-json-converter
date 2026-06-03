import { Transform } from "stream";

const escapeXml = (value) => {
  if (value === null || value === undefined) return "";
  return String(value).replace(/[<>&'\"]/g, (char) => {
    switch (char) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case "'":
        return "&apos;";
      case '"':
        return "&quot;";
      default:
        return char;
    }
  });
};

const formatAttributes = (attrs) =>
  Object.entries(attrs || {})
    .map(([key, value]) => ` ${key}="${escapeXml(String(value))}"`)
    .join("");

const serializeXml = (key, value, indent = "", depth = 0) => {
  const spacing = indent.repeat(depth);
  const nextIndent = indent.repeat(depth + 1);

  if (value === null || value === undefined) {
    return `${spacing}<${key}/>`;
  }

  if (typeof value !== "object") {
    return `${spacing}<${key}>${escapeXml(value)}</${key}>`;
  }

  const attributes = value["@attributes"];
  const text = value["#text"];
  const cdata = value["#cdata"];
  const children = { ...value };
  delete children["@attributes"];
  delete children["#text"];
  delete children["#cdata"];

  const opening = `<${key}${formatAttributes(attributes)}>`;
  const closing = `</${key}>`;
  const hasChildren = Object.keys(children).length > 0;

  if (!hasChildren && text !== undefined) {
    const body = cdata ? `<![CDATA[${String(text)}]]>` : escapeXml(text);
    return `${spacing}${opening}${body}${closing}`;
  }

  if (!hasChildren && cdata !== undefined) {
    return `${spacing}${opening}<![CDATA[${String(cdata)}]]>${closing}`;
  }

  const childXml = Object.entries(children)
    .flatMap(([childKey, childValue]) => {
      if (Array.isArray(childValue)) {
        return childValue.map((item) =>
          serializeXml(childKey, item, indent, depth + 1),
        );
      }
      return serializeXml(childKey, childValue, indent, depth + 1);
    })
    .join("\n");

  const body =
    text !== undefined ? `${nextIndent}${escapeXml(String(text))}\n` : "";
  return `${spacing}${opening}\n${body}${childXml}${childXml ? `\n${spacing}` : ""}${closing}`;
};

const isWhitespace = (char) => /\s/.test(char);

const parsePrimitive = (token) => {
  if (token === "null") return null;
  if (token === "true") return true;
  if (token === "false") return false;
  if (/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/.test(token)) {
    const number = Number(token);
    if (!Number.isNaN(number)) return number;
  }
  throw new Error(`Invalid JSON literal: ${token}`);
};

const buildXmlRoot = (rootValue, customRootTag = null) => {
  const header = '<?xml version="1.0" encoding="UTF-8"?>';
  const rootName = customRootTag || "root";

  if (Array.isArray(rootValue)) {
    const items = rootValue
      .map((item) => serializeXml("item", item, "  ", 1))
      .join("\n");
    return `${header}\n<${rootName}>\n${items}\n</${rootName}>`;
  }

  if (typeof rootValue === "object" && rootValue !== null) {
    const keys = Object.keys(rootValue);
    if (keys.length === 1 && !customRootTag) {
      return `${header}\n${serializeXml(keys[0], rootValue[keys[0]], "  ", 0)}`;
    }
  }

  return `${header}\n${serializeXml(rootName, rootValue, "  ", 0)}`;
};

const appendValueToContext = (context, value) => {
  if (context.type === "array") {
    context.value.push(value);
    return;
  }

  if (context.type === "object") {
    if (context.pendingKey === null) {
      throw new Error("JSON object is missing a key before the value.");
    }
    context.value[context.pendingKey] = value;
    context.pendingKey = null;
  }
};

const sanitizeXmlName = (value) => {
  if (!value) return null;
  const name = String(value).trim();
  if (!/^[A-Za-z_][A-Za-z0-9_.:-]*$/.test(name)) {
    throw new Error(`Invalid XML root tag name: ${name}`);
  }
  return name;
};

export class JsonToXmlTransform extends Transform {
  constructor(options = {}) {
    super(options);
    this.buffer = "";
    this.stack = [];
    this.state = "start";
    this.token = "";
    this.stringMode = false;
    this.escapeMode = false;
    this.unicodeBuffer = "";
    this.pendingKey = null;
    this.root = null;
    this.position = 0;
    this.rootTag = sanitizeXmlName(options.rootTag);
  }

  _transform(chunk, encoding, callback) {
    try {
      this.buffer += chunk.toString("utf8");
      this.processBuffer(false);
      callback();
    } catch (error) {
      callback(
        new Error(
          `JSON parsing failed at position ${this.position}: ${error.message}`,
        ),
      );
    }
  }

  _flush(callback) {
    try {
      this.processBuffer(true);

      if (this.stack.length > 0) {
        throw new Error(
          "Unexpected end of JSON payload. Object or array was not closed.",
        );
      }

      if (this.root === null) {
        throw new Error("Empty JSON payload received.");
      }

      this.push(buildXmlRoot(this.root, this.rootTag));
      callback();
    } catch (error) {
      callback(new Error(`Malformed JSON payload: ${error.message}`));
    }
  }

  processBuffer(isFinal) {
    const length = this.buffer.length;
    let index = 0;

    const readChar = () => this.buffer[index];
    const advance = () => {
      index += 1;
      this.position += 1;
    };

    const flushToken = () => {
      if (this.token.length === 0) return null;
      const value = parsePrimitive(this.token);
      this.token = "";
      return value;
    };

    const currentContext = () => this.stack[this.stack.length - 1];

    const openContext = (type) => {
      const context = {
        type,
        value: type === "object" ? {} : [],
        pendingKey: null,
        expect: type === "object" ? "key" : "value",
      };
      this.stack.push(context);
    };

    const closeContext = () => {
      const finished = this.stack.pop();
      const value = finished.value;
      if (this.stack.length === 0) {
        if (this.root !== null) {
          throw new Error("Multiple JSON root elements detected.");
        }
        this.root = value;
        return;
      }
      appendValueToContext(this.stack[this.stack.length - 1], value);
    };

    while (index < length) {
      const char = readChar();

      if (this.stringMode) {
        if (this.escapeMode) {
          switch (char) {
            case '"':
            case "\\":
            case "/":
              this.token += char;
              break;
            case "b":
              this.token += "\b";
              break;
            case "f":
              this.token += "\f";
              break;
            case "n":
              this.token += "\n";
              break;
            case "r":
              this.token += "\r";
              break;
            case "t":
              this.token += "\t";
              break;
            case "u":
              this.unicodeBuffer = "";
              break;
            default:
              throw new Error(`Invalid escape sequence: ${char}`);
          }
          this.escapeMode = false;
          if (char === "u") {
            this.state = "unicode";
          }
          advance();
          continue;
        }

        if (this.state === "unicode") {
          this.unicodeBuffer += char;
          if (this.unicodeBuffer.length === 4) {
            const codePoint = parseInt(this.unicodeBuffer, 16);
            if (Number.isNaN(codePoint)) {
              throw new Error(
                `Invalid unicode escape: \\u${this.unicodeBuffer}`,
              );
            }
            this.token += String.fromCharCode(codePoint);
            this.state = "string";
            this.unicodeBuffer = "";
          }
          advance();
          continue;
        }

        if (char === "\\") {
          this.escapeMode = true;
          advance();
          continue;
        }

        if (char === '"') {
          this.stringMode = false;
          const value = this.token;
          this.token = "";
          if (!this.stack.length) {
            this.root = value;
          } else {
            const current = currentContext();
            if (current.type === "object" && current.expect === "key") {
              current.pendingKey = value;
              current.expect = "colon";
            } else {
              appendValueToContext(current, value);
              current.expect = current.type === "object" ? "comma" : "comma";
            }
          }
          advance();
          continue;
        }

        this.token += char;
        advance();
        continue;
      }

      const current = currentContext();

      if (isWhitespace(char)) {
        advance();
        continue;
      }

      if (char === '"') {
        this.stringMode = true;
        this.state = "string";
        this.token = "";
        advance();
        continue;
      }

      if (char === "{") {
        openContext("object");
        advance();
        continue;
      }

      if (char === "[") {
        openContext("array");
        advance();
        continue;
      }

      if (char === "}") {
        if (this.token.length) {
          const value = flushToken();
          appendValueToContext(current, value);
        }
        closeContext();
        advance();
        continue;
      }

      if (char === "]") {
        if (this.token.length) {
          const value = flushToken();
          appendValueToContext(current, value);
        }
        closeContext();
        advance();
        continue;
      }

      if (char === ":") {
        if (
          !current ||
          current.type !== "object" ||
          current.expect !== "colon"
        ) {
          throw new Error(
            "Unexpected ':' in JSON, expected a key-value delimiter.",
          );
        }
        current.expect = "value";
        advance();
        continue;
      }

      if (char === ",") {
        if (!current) {
          throw new Error("Unexpected ',' in JSON payload.");
        }
        if (current.type === "object") {
          current.expect = "key";
        }
        advance();
        continue;
      }

      if (
        char === "t" ||
        char === "f" ||
        char === "n" ||
        char === "-" ||
        /[0-9]/.test(char)
      ) {
        const literalStart = index;
        while (index < length && /[A-Za-z0-9+\-.eE]/.test(this.buffer[index])) {
          index += 1;
        }
        const tokenText = this.buffer.slice(literalStart, index);
        const value = parsePrimitive(tokenText);
        if (!this.stack.length) {
          this.root = value;
        } else {
          appendValueToContext(current, value);
          if (current.type === "object") current.expect = "comma";
        }
        this.position += tokenText.length;
        continue;
      }

      throw new Error(`Unexpected character '${char}' in JSON payload.`);
    }

    if (isFinal && this.stringMode) {
      throw new Error("Unterminated JSON string.");
    }

    this.buffer = "";
  }
}
