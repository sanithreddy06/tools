import { defineCategory } from "./helpers";

const t = defineCategory("archive", { processing: "wasm", inputs: ["ZIP", "TAR", "GZ", "TGZ"], outputs: ["Files"] });

export const archiveTools = [
  t({ slug: "zip-creator", name: "ZIP creator", icon: "file-archive", engine: "zip-create", config: { mode: "create" }, inputs: ["Any files"], outputs: ["ZIP"], popular: true,
    description: "Pack files into a ZIP archive with your choice of compression level.", keywords: ["make zip", "compress files", "zip files"] }),
  t({ slug: "zip-extractor", name: "ZIP extractor", icon: "folder", engine: "archive-extract", config: { accept: "zip" }, inputs: ["ZIP"], popular: true,
    description: "Open ZIP files, preview the contents and download individual files or everything.", keywords: ["unzip", "open zip", "extract zip"] }),
  t({ slug: "tar-extractor", name: "TAR extractor", icon: "folder", engine: "archive-extract", config: { accept: "tar" }, inputs: ["TAR", "TAR.GZ", "TGZ"],
    description: "Extract .tar and .tar.gz archives (ustar, GNU and pax long names).", keywords: ["untar", "tar.gz", "tgz", "extract tarball"] }),
  t({ slug: "gzip-extractor", name: "GZIP extractor", icon: "folder", engine: "archive-extract", config: { accept: "gzip" }, inputs: ["GZ"],
    description: "Decompress .gz files, and unpack them further if they contain a TAR archive.", keywords: ["gunzip", "open gz", "decompress gz"] }),
  t({ slug: "archive-viewer", name: "Archive contents viewer", icon: "eye", engine: "archive-extract", config: { accept: "any", view: true }, outputs: [],
    description: "List every file in a ZIP, TAR or GZIP archive with sizes, dates and compression ratios, without extracting.", keywords: ["list zip contents", "peek zip", "what's in this zip"] }),
  t({ slug: "extract-selected-files", name: "Extract selected files", icon: "check-square", engine: "archive-extract", config: { accept: "any", select: true },
    description: "Choose exactly which files to extract from an archive and download them as a smaller ZIP.", keywords: ["partial extract", "pick files from zip"] }),
  t({ slug: "batch-file-packager", name: "Batch file packaging", icon: "package", engine: "zip-create", config: { mode: "batch" }, inputs: ["Any files"], outputs: ["ZIP"],
    description: "Package files into several ZIPs by count or size, for upload limits or email attachments.", keywords: ["split zip", "multiple zips", "bundle files"] }),
  t({ slug: "zip-password-protect", name: "ZIP password protection", icon: "lock", engine: "zip-create", config: { mode: "encrypt" }, inputs: ["Any files"], outputs: ["ZIP"],
    description: "Create AES-256 encrypted ZIP archives that open in 7-Zip, WinRAR, macOS Archive Utility (ZipCrypto) and others.", keywords: ["encrypted zip", "password zip", "aes zip"],
    notes: ["AES-256 is strong but Windows File Explorer cannot open AES ZIPs; use 7-Zip. ZipCrypto opens everywhere but is weak and only deters casual access."] }),
  t({ slug: "zip-password-extract", name: "Extract password-protected ZIP", icon: "unlock", engine: "archive-extract", config: { accept: "zip", password: true }, inputs: ["ZIP"],
    description: "Extract AES or ZipCrypto encrypted ZIP files when you know the password.", keywords: ["unzip with password", "encrypted zip open"] }),
  t({ slug: "folder-compressor", name: "File/folder compression", icon: "folder", engine: "zip-create", config: { mode: "folder" }, inputs: ["Folder", "Any files"], outputs: ["ZIP"],
    description: "Compress a whole folder, keeping its sub-folder structure, into a ZIP.", keywords: ["zip folder", "compress directory"] }),
  t({ slug: "archive-inspector", name: "Archive format inspector", icon: "file-search", engine: "archive-inspect", inputs: ["Any archive"], outputs: [],
    description: "Identify archive formats from their signatures, including RAR, 7z, XZ, BZip2 and Zstandard, and report what can be opened here.", keywords: ["what archive is this", "rar", "7z", "detect archive"],
    notes: ["RAR and 7z archives are identified but cannot be extracted here: there is no maintained, permissively licensed browser decoder for them."] }),
];
