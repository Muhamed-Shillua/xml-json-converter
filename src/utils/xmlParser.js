import { Transform } from "stream";

const isWhitespace = (char) => /\s/.test(char);

const inferValue = (text) => {
  const trimmed = text.trim();
  if (trimmed === "") return "";
  if (/^(true|false)$/i.test(trimmed)) return trimmed.toLowerCase() === "true";
  if (/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/.test(trimmed)) {
    const number = Number(trimmed);
    if (!Number.isNaN(number)) return number;
  }
  return trimmed;
};

const addChild = (container, key, value) => {
  if (container[key] === undefined) {
    container[key] = value;
    return;
  }
  if (Array.isArray(container[key])) {
    container[key].push(value);
    return;
  }
  container[key] = [container[key], value];
};

const parseAttributes = (source) => {
  const attrs = {};
  const regex = /([A-Za-z_:][-A-Za-z0-9_:.]*)\s*=\s*(["'])(.*?)\2/g;
  let match;
  while ((match = regex.exec(source)) !== null) {
    attrs[match[1]] = match[3];
  }
  return attrs;
};

const sanitizeText = (text) => text.replace(/\s+/g, " ").trim();

export class XmlToJsonTransform extends Transform {
  constructor(options = {}) {
    super(options);
    this.buffer = "";
    this.position = 0;
    this.stack = [];
    this.root = [];
  }

  _transform(chunk, encoding, callback) {
    try {
      this.buffer += chunk.toString("utf8");
      this.processBuffer(false);
      callback();
    } catch (error) {
      callback(
        new Error(
          `XML parsing failed at position ${this.position}: ${error.message}`,
        ),
      );
    }
  }

  _flush(callback) {
    try {
      this.processBuffer(true);
      if (this.stack.length > 0) {
        throw new Error(
          "Unexpected end of XML payload. Some tags were not closed.",
        );
      }
      if (this.root.length === 0) {
        throw new Error("Empty XML payload received.");
      }
      const payload =
        this.root.length === 1 ? this.root[0] : Object.assign({}, ...this.root);
      this.push(JSON.stringify(payload, null, 2));
      callback();
    } catch (error) {
      callback(new Error(`Malformed XML payload: ${error.message}`));
    }
  }

  processBuffer(isFinal) {
    let cursor = 0;

    const flushText = (text) => {
      if (!this.stack.length) return;
      const node = this.stack[this.stack.length - 1];
      node.text += text;
    };

    while (cursor < this.buffer.length) {
      const openIndex = this.buffer.indexOf("<", cursor);
      if (openIndex === -1) {
        if (isFinal) {
          flushText(this.buffer.slice(cursor));
          cursor = this.buffer.length;
        }
        break;
      }

      if (openIndex > cursor) {
        const textChunk = this.buffer.slice(cursor, openIndex);
        flushText(textChunk);
      }

      const next = this.buffer.slice(openIndex);

      if (next.startsWith("<!--")) {
        const closeIndex = this.buffer.indexOf("-->", openIndex + 4);
        if (closeIndex === -1) {
          if (isFinal) throw new Error("Unterminated XML comment.");
          break;
        }
        cursor = closeIndex + 3;
        this.position = cursor;
        continue;
      }

      if (next.startsWith("<?")) {
        const closeIndex = this.buffer.indexOf("?>", openIndex + 2);
        if (closeIndex === -1) {
          if (isFinal) throw new Error("Unterminated XML declaration.");
          break;
        }
        cursor = closeIndex + 2;
        this.position = cursor;
        continue;
      }

      if (next.startsWith("<![CDATA[")) {
        const closeIndex = this.buffer.indexOf("]]>", openIndex + 9);
        if (closeIndex === -1) {
          if (isFinal) throw new Error("Unterminated CDATA section.");
          break;
        }
        const cdataText = this.buffer.slice(openIndex + 9, closeIndex);
        if (this.stack.length) {
          const node = this.stack[this.stack.length - 1];
          node.cdata = true;
          node.text += cdataText;
        }
        cursor = closeIndex + 3;
        this.position = cursor;
        continue;
      }

      const endIndex = this.buffer.indexOf(">", openIndex + 1);
      if (endIndex === -1) {
        if (isFinal) throw new Error("Unterminated XML tag.");
        break;
      }

      const tagContent = this.buffer.slice(openIndex + 1, endIndex).trim();
      cursor = endIndex + 1;
      this.position = cursor;

      if (tagContent.startsWith("/")) {
        this.closeTag(tagContent.slice(1).trim());
        continue;
      }

      const selfClosing = tagContent.endsWith("/");
      const tagSource = selfClosing
        ? tagContent.slice(0, -1).trim()
        : tagContent;
      const name = tagSource.split(/\s+/)[0];
      const attrs = parseAttributes(tagSource);
      this.openTag(name, attrs, selfClosing);
    }

    this.buffer = this.buffer.slice(cursor);
  }

  openTag(name, attrs, selfClosing) {
    const node = {
      name,
      attrs: Object.keys(attrs).length ? attrs : null,
      children: {},
      text: "",
      cdata: false,
    };

    if (selfClosing) {
      this.pushNode(node);
      return;
    }

    this.stack.push(node);
  }

  closeTag(name) {
    if (!this.stack.length) {
      throw new Error(
        `Closing tag </${name}> found without matching open tag.`,
      );
    }

    const node = this.stack.pop();
    if (node.name !== name) {
      throw new Error(
        `Tag mismatch: expected </${node.name}> but found </${name}>.`,
      );
    }

    this.pushNode(node);
  }

  pushNode(node) {
    const value = this.buildNodeValue(node);
    if (!this.stack.length) {
      this.root.push({ [node.name]: value });
      return;
    }

    const parent = this.stack[this.stack.length - 1];
    addChild(parent.children, node.name, value);
  }

  buildNodeValue(node) {
    const hasChildren = Object.keys(node.children).length > 0;
    const text = sanitizeText(node.text);
    const typedText = node.cdata ? node.text : inferValue(text);

    if (node.attrs && !hasChildren) {
      const result = { "@attributes": node.attrs };
      if (text !== "") {
        if (node.cdata) result["#cdata"] = node.text;
        else result["#text"] = typedText;
      }
      return result;
    }

    if (hasChildren) {
      const result = { ...node.children };
      if (node.attrs) {
        result["@attributes"] = node.attrs;
      }
      if (text !== "") {
        result["#text"] = node.cdata ? node.text : typedText;
      }
      return result;
    }

    if (text === "") return null;
    return node.cdata ? { "#cdata": node.text } : typedText;
  }
}
