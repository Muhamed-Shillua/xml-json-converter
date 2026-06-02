# XML-JSON Bidirectional Stream Converter

A RESTful API and web interface for bidirectional XML and JSON conversion. The application is built with Node.js and Express using a layered architecture and native stream processing to support efficient handling of large payloads.

## Overview

This project provides two conversion pipelines:

- XML to JSON
- JSON to XML

Unlike typical implementations that depend on external parsing libraries, the conversion logic is implemented using custom JavaScript utilities and Node.js Streams. This approach reduces dependencies, improves control over the transformation process, and enables scalable processing of large request bodies.

## Key Features

### Bidirectional Conversion

- Convert XML documents to JSON.
- Convert JSON documents to XML.
- Support dynamic root element generation during JSON-to-XML conversion.

### Stream-Based Processing

- Built on Node.js Transform Streams.
- Processes data incrementally rather than loading entire payloads into memory.
- Designed to maintain predictable memory usage when handling large files.

### Layered Architecture

The application follows a strict separation of concerns:

- Routes
- Controllers
- Services
- Middlewares
- Utilities

This structure improves maintainability, testability, and scalability.

### Native Parsing Logic

- No external XML parsing libraries.
- Custom JavaScript parsing and transformation utilities.
- Reduced dependency footprint.

---

## Project Structure

```text
xml-json-converter/
├── src/
│   ├── config/
│   ├── controllers/
│   ├── middlewares/
│   ├── public/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   └── app.js
├── .gitignore
├── package.json
├── README.md
└── server.js
```

### Directory Responsibilities

| Directory   | Responsibility                                     |
| ----------- | -------------------------------------------------- |
| config      | Application configuration and environment settings |
| controllers | Request handling and response management           |
| middlewares | Validation and error handling                      |
| routes      | API route definitions                              |
| services    | Business logic and orchestration                   |
| utils       | Stream processors and conversion utilities         |
| public      | Frontend assets                                    |
| app.js      | Express application configuration                  |
| server.js   | Application entry point                            |

---

## Technology Stack

| Component         | Technology            |
| ----------------- | --------------------- |
| Runtime           | Node.js               |
| Framework         | Express.js            |
| Processing Engine | Node.js Streams       |
| Frontend          | HTML, CSS, JavaScript |
| Module System     | ES Modules            |

---

## Installation

### Prerequisites

- Node.js 18 or later
- Git

### Clone the Repository

```bash
git clone https://github.com/Muhamed-Shillua/xml-json-converter.git

cd xml-json-converter
```

### Install Dependencies

```bash
npm install
```

### Run the Application

Production:

```bash
npm start
```

Development:

```bash
npm run dev
```

The application will be available at:

```text
http://localhost:3000
```

---

## API Reference

### Convert XML to JSON

**Request**

```http
POST /api/v1/convert/xml-to-json
Content-Type: application/xml
```

**Body**

```xml
<user>
  <name>John</name>
  <age>25</age>
</user>
```

**Response**

```json
{
  "user": {
    "name": "John",
    "age": "25"
  }
}
```

---

### Convert JSON to XML

**Request**

```http
POST /api/v1/convert/json-to-xml
Content-Type: application/json
```

Optional query parameter:

```text
?root=customRoot
```

**Body**

```json
{
  "user": {
    "name": "John",
    "age": 25
  }
}
```

**Response**

```xml
<user>
  <name>John</name>
  <age>25</age>
</user>
```

---

## Architecture

```text
Client
  │
  ▼
Routes
  │
  ▼
Controllers
  │
  ▼
Services
  │
  ▼
Stream Utilities
  │
  ▼
Response
```

Each layer has a clearly defined responsibility, enabling independent maintenance and extension without affecting other parts of the system.

---

## Performance Considerations

- Stream-based processing minimizes memory consumption.
- Suitable for large XML and JSON payloads.
- Eliminates dependency overhead associated with third-party parsing libraries.
- Designed for predictable and scalable request processing.

---

## License

This project is licensed under the MIT License.
