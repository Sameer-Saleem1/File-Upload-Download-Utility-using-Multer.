const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const app = express();

const uploadsDir = "./uploads";
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

const upload = multer({
  dest: uploadsDir,
  limits: { fileSize: 5 * 1024 * 1024 },
});

// Middleware
app.use(express.static("public"));
app.use(express.json());

function readFileExample(filename) {
  const filePath = path.join(uploadsDir, filename);

  // Synchronous read
  try {
    const data = fs.readFileSync(filePath, "utf8");
    console.log("File read successfully (sync):", data.length, "characters");
    return data;
  } catch (error) {
    console.error("Error reading file:", error.message);
  }

  fs.readFile(filePath, "utf8", (err, data) => {
    if (err) {
      console.error("Error reading file (async):", err.message);
      return;
    }
    console.log("File read successfully (async):", data.length, "characters");
  });
}

function writeFileExample(filename, content) {
  const filePath = path.join(uploadsDir, filename);

  fs.writeFile(filePath, content, "utf8", (err) => {
    if (err) {
      console.error("Error writing file:", err.message);
      return;
    }
    console.log("File written successfully:", filename);
  });
}

function getFileInfo(filename) {
  const filePath = path.join(uploadsDir, filename);

  try {
    const stats = fs.statSync(filePath);
    return {
      size: stats.size,
      created: stats.birthtime,
      modified: stats.mtime,
      isFile: stats.isFile(),
    };
  } catch (error) {
    console.error("Error getting file info:", error.message);
    return null;
  }
}

function listFiles() {
  try {
    const files = fs.readdirSync(uploadsDir);
    console.log("Files in uploads directory:", files);
    return files;
  } catch (error) {
    console.error("Error listing files:", error.message);
    return [];
  }
}

function readStreamExample(filename) {
  const filePath = path.join(uploadsDir, filename);
  const readStream = fs.createReadStream(filePath);

  console.log("Starting to read file with stream...");

  readStream.on("data", (chunk) => {
    console.log(`Received ${chunk.length} bytes of data`);
  });

  readStream.on("end", () => {
    console.log("Finished reading file");
  });

  readStream.on("error", (error) => {
    console.error("Stream error:", error.message);
  });

  return readStream;
}

function writeStreamExample(filename, data) {
  const filePath = path.join(uploadsDir, filename);
  const writeStream = fs.createWriteStream(filePath);

  console.log("Starting to write file with stream...");

  writeStream.write(data);
  writeStream.end();

  writeStream.on("finish", () => {
    console.log("Finished writing file");
  });

  writeStream.on("error", (error) => {
    console.error("Write stream error:", error.message);
  });

  return writeStream;
}

function copyFileWithStreams(sourceFile, destFile) {
  const sourcePath = path.join(uploadsDir, sourceFile);
  const destPath = path.join(uploadsDir, destFile);

  const readStream = fs.createReadStream(sourcePath);
  const writeStream = fs.createWriteStream(destPath);

  console.log(`Copying ${sourceFile} to ${destFile} using streams...`);

  // Pipe - connects read stream to write stream
  readStream.pipe(writeStream);

  writeStream.on("finish", () => {
    console.log("File copied successfully!");
  });

  readStream.on("error", (error) => {
    console.error("Error reading source file:", error.message);
  });

  writeStream.on("error", (error) => {
    console.error("Error writing destination file:", error.message);
  });
}

app.post("/upload", upload.single("file"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  console.log("File uploaded:", req.file);

  res.json({
    message: "File uploaded successfully!",
    filename: req.file.filename,
    originalName: req.file.originalname,
    size: req.file.size,
  });
});

// Download a file using streams
app.get("/download/:filename", (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(uploadsDir, filename);

  // Check if file exists
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "File not found" });
  }

  console.log("Downloading file:", filename);

  // Set headers for download
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

  // Create read stream and pipe to response
  const readStream = fs.createReadStream(filePath);
  readStream.pipe(res);

  readStream.on("error", (error) => {
    console.error("Download error:", error.message);
    res.status(500).json({ error: "Download failed" });
  });
});

// List all uploaded files
app.get("/files", (req, res) => {
  const files = listFiles();
  const filesWithInfo = files.map((filename) => {
    const info = getFileInfo(filename);
    return {
      filename,
      ...info,
    };
  });

  res.json({
    count: files.length,
    files: filesWithInfo,
  });
});

// Delete a file
app.delete("/files/:filename", (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(uploadsDir, filename);

  try {
    fs.unlinkSync(filePath);
    console.log("File deleted:", filename);
    res.json({ message: "File deleted successfully" });
  } catch (error) {
    console.error("Delete error:", error.message);
    res.status(500).json({ error: "Failed to delete file" });
  }
});

// Read file content
app.get("/read/:filename", (req, res) => {
  const filename = req.params.filename;
  const content = readFileExample(filename);

  if (content) {
    res.json({ filename, content });
  } else {
    res.status(404).json({ error: "Could not read file" });
  }
});

// Create a text file
app.post("/create", (req, res) => {
  const { filename, content } = req.body;

  if (!filename || !content) {
    return res.status(400).json({ error: "Filename and content required" });
  }

  writeFileExample(filename, content);
  res.json({ message: "File created successfully", filename });
});

// Copy a file
app.post("/copy", (req, res) => {
  const { sourceFile, destFile } = req.body;

  if (!sourceFile || !destFile) {
    return res
      .status(400)
      .json({ error: "Source and destination filenames required" });
  }

  copyFileWithStreams(sourceFile, destFile);
  res.json({ message: "File copy started", sourceFile, destFile });
});

// Simple HTML page for testing
app.get("/", (req, res) => {
  res.send(`
<html>
<head><title>File Upload/Download Utility</title></head>
<body style="font-family: Arial, sans-serif; background: #f4f7fa; margin: 0; padding: 0;">

    <div style="max-width: 800px; margin: 40px auto; padding: 30px; background: #fff; border-radius: 10px; box-shadow: 0px 4px 12px rgba(0,0,0,0.1);">

        <h1 style="text-align: center; color: #333; margin-bottom: 30px;">Simple File Upload/Download Utility</h1>
        
        <h2 style="color: #444; border-bottom: 2px solid #ddd; padding-bottom: 5px;">Upload File</h2>
        <form action="/upload" method="post" enctype="multipart/form-data" style="margin-top: 15px;">
            <input type="file" name="file" required style="padding: 8px; border: 1px solid #ccc; border-radius: 5px;">
            <button type="submit" style="background: #4CAF50; color: white; padding: 8px 15px; border: none; border-radius: 5px; cursor: pointer; margin-left: 10px;">Upload</button>
        </form>
        
        <h2 style="color: #444; border-bottom: 2px solid #ddd; padding-bottom: 5px; margin-top: 30px;">Create Text File</h2>
        <form id="createForm" style="margin-top: 15px;">
            <input type="text" id="filename" placeholder="filename.txt" required style="width: 100%; padding: 10px; border: 1px solid #ccc; border-radius: 5px;">
            <br><br>
            <textarea id="content" placeholder="File content..." required style="width: 100%; height: 120px; padding: 10px; border: 1px solid #ccc; border-radius: 5px; resize: vertical;"></textarea>
            <br><br>
            <button type="submit" style="background: #2196F3; color: white; padding: 10px 20px; border: none; border-radius: 5px; cursor: pointer;">Create File</button>
        </form>
        
        <h2 style="color: #444; border-bottom: 2px solid #ddd; padding-bottom: 5px; margin-top: 30px;">API Endpoints</h2>
        <ul style="line-height: 1.8; color: #555;">
            <li>GET <code>/files</code> - List all files</li>
            <li>GET <code>/download/:filename</code> - Download file</li>
            <li>GET <code>/read/:filename</code> - Read file content</li>
            <li>DELETE <code>/files/:filename</code> - Delete file</li>
            <li>POST <code>/copy</code> - Copy file</li>
        </ul>
    </div>

    <script>
        document.getElementById('createForm').onsubmit = function(e) {
            e.preventDefault();
            const filename = document.getElementById('filename').value;
            const content = document.getElementById('content').value;
            
            fetch('/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ filename, content })
            })
            .then(response => response.json())
            .then(data => {
                alert('File created: ' + data.filename);
                document.getElementById('createForm').reset();
            })
            .catch(error => alert('Error: ' + error));
        };
    </script>
</body>
</html>
`);
});

// Start server
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📁 Upload directory: ${uploadsDir}`);
  console.log("\n📖 Key Learning Points:");
  console.log("1. fs.readFile() vs fs.readFileSync() - Async vs Sync");
  console.log("2. fs.createReadStream() - Memory efficient for large files");
  console.log("3. stream.pipe() - Connect readable to writable streams");
  console.log("4. File operations: upload, download, copy, delete");
  console.log("5. Error handling in file operations");
});

// ============================================================================
// PRACTICE EXAMPLES - Run these to understand concepts
// ============================================================================

// Example usage after server starts:
setTimeout(() => {
  console.log("\n🧪 Running practice examples...");

  // Create a sample file
  writeFileExample(
    "sample.txt",
    "Hello World! This is a sample file for practicing Node.js streams."
  );

  // Wait a bit then read it
  setTimeout(() => {
    readFileExample("sample.txt");

    // Copy the file using streams
    setTimeout(() => {
      copyFileWithStreams("sample.txt", "sample_copy.txt");
    }, 1000);
  }, 1000);
}, 2000);

/*
============================================================================
TESTING COMMANDS (use these in terminal or Postman):

1. Upload file:
   curl -X POST -F "file=@yourfile.txt" http://localhost:3000/upload

2. List files:
   curl http://localhost:3000/files

3. Download file:
   curl -O http://localhost:3000/download/filename

4. Read file content:
   curl http://localhost:3000/read/filename

5. Create text file:
   curl -X POST -H "Content-Type: application/json" \
   -d '{"filename":"test.txt","content":"Hello World"}' \
   http://localhost:3000/create

6. Copy file:
   curl -X POST -H "Content-Type: application/json" \
   -d '{"sourceFile":"test.txt","destFile":"test_copy.txt"}' \
   http://localhost:3000/copy

7. Delete file:
   curl -X DELETE http://localhost:3000/files/filename

============================================================================
KEY CONCEPTS LEARNED:

✅ File System Operations:
   - fs.readFile(), fs.writeFile(), fs.readFileSync()
   - fs.stat(), fs.readdir(), fs.unlink()

✅ Streams:
   - fs.createReadStream() - Memory efficient reading
   - fs.createWriteStream() - Memory efficient writing
   - stream.pipe() - Connecting streams
   - Event-driven: 'data', 'end', 'error', 'finish'

✅ Practical Applications:
   - File uploads with multer
   - File downloads with streaming
   - File copying, reading, deleting
   - Error handling

============================================================================
*/
