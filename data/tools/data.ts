import { defineCategory } from "./helpers";

const t = defineCategory("data", { inputs: ["CSV"], outputs: ["CSV"] });
type P = Parameters<typeof t>[0];
const csv = (slug: string, name: string, mode: string, icon: P["icon"], description: string, keywords: string[], extra: Partial<P> = {}) =>
  t({ slug, name, icon, engine: "csv-tool", config: { mode }, description, keywords, ...extra });

export const dataTools = [
  csv("csv-viewer", "CSV viewer", "view", "table", "Open large CSV and TSV files in a fast, virtualised table with sorting and search.", ["open csv", "csv reader", "tsv viewer"], { popular: true, outputs: [] }),
  csv("duplicate-rows", "Duplicate row finder", "duplicates", "copy", "Find and remove duplicate rows, comparing all or selected columns.", ["dedupe csv", "remove duplicate rows"]),
  csv("csv-column-filter", "CSV column filter", "drop-columns", "filter", "Remove the columns you don't need from a CSV.", ["remove columns", "delete csv columns"]),
  csv("csv-column-selector", "CSV column selector", "select-columns", "columns", "Pick and reorder the columns to keep.", ["choose columns", "reorder columns"]),
  csv("csv-sort", "CSV sorting", "sort", "sort", "Sort rows by one or more columns, numerically or alphabetically.", ["sort csv"]),
  csv("csv-filter", "CSV filtering", "filter", "filter", "Keep rows that match conditions such as contains, equals, greater than or regex.", ["filter rows", "query csv"]),
  csv("csv-merge", "CSV merging", "merge", "merge", "Stack CSV files with matching headers, or join two files on a key column.", ["combine csv", "join csv", "append csv"], { inputs: ["CSV (multiple)"] }),
  csv("csv-split", "CSV splitting", "split", "split", "Split a CSV into files by row count or by the values of a column.", ["break csv", "chunk csv"], { outputs: ["ZIP"] }),
  csv("csv-cleaner", "CSV cleaning", "clean", "eraser", "Trim cells, drop empty rows and columns, normalise headers and fix line endings.", ["clean csv", "tidy data"]),
  csv("csv-statistics", "CSV statistics", "stats", "bar-chart", "Per-column count, distinct values, min, max, mean, median and standard deviation.", ["csv summary", "describe data", "column stats"], { outputs: ["CSV"] }),
  csv("csv-chart", "CSV chart generator", "chart", "chart", "Turn CSV columns into bar, line or pie charts and export them as SVG or PNG.", ["graph csv", "plot csv", "csv to chart"], { outputs: ["SVG", "PNG"] }),
  t({ slug: "json-compare", name: "JSON comparison", icon: "git-compare", engine: "json-compare", inputs: ["JSON"], outputs: [],
    description: "Compare two JSON documents structurally and list added, removed and changed paths.", keywords: ["json diff", "compare json objects"] }),
  t({ slug: "json-schema-validator", name: "JSON schema validator", icon: "check-circle", engine: "json-schema", inputs: ["JSON", "JSON Schema"], outputs: [],
    description: "Validate JSON against a JSON Schema (draft 4 to 2020-12) and see every error with its path.", keywords: ["validate json schema", "ajv", "schema check"] }),
  t({ slug: "json-to-xml", name: "JSON to XML", icon: "code", engine: "text-transform", config: { op: "json-to-xml" }, inputs: ["JSON"], outputs: ["XML"],
    description: "Convert JSON into well-formed XML with a configurable root element.", keywords: ["convert json xml"] }),
  t({ slug: "xml-to-json", name: "XML to JSON", icon: "braces", engine: "text-transform", config: { op: "xml-to-json" }, inputs: ["XML"], outputs: ["JSON"],
    description: "Convert XML to JSON, keeping attributes under an @ prefix.", keywords: ["convert xml json", "parse xml"] }),
  csv("data-table-editor", "Data table editor", "edit", "table", "Edit CSV data in a spreadsheet-like grid: add, delete and edit rows and columns.", ["edit csv", "csv editor", "spreadsheet editor"]),
  t({ slug: "csv-to-markdown", name: "CSV to Markdown table", icon: "table", engine: "text-transform", config: { op: "csv-to-markdown" }, inputs: ["CSV"], outputs: ["Markdown"],
    description: "Turn CSV into an aligned Markdown table for READMEs and docs.", keywords: ["markdown table generator", "csv md"] }),
  t({ slug: "excel-to-json", name: "Excel to JSON", icon: "braces", engine: "spreadsheet", config: { mode: "to-json" }, inputs: ["XLSX"], outputs: ["JSON"],
    description: "Convert a worksheet into a JSON array of row objects.", keywords: ["xlsx to json", "spreadsheet to json"] }),
  t({ slug: "json-to-excel", name: "JSON to Excel", icon: "sheet", engine: "spreadsheet", config: { mode: "from-json" }, inputs: ["JSON"], outputs: ["XLSX"],
    description: "Turn an array of JSON objects into an .xlsx workbook.", keywords: ["json to xlsx", "json spreadsheet"] }),
  t({ slug: "csv-to-pdf", name: "CSV to PDF", icon: "file-output", engine: "table-pdf", processing: "browser", outputs: ["PDF"],
    description: "Print CSV data as a paginated PDF table with repeating headers.", keywords: ["csv pdf", "table to pdf", "print csv"] }),
];
