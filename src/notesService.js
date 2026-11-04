const fs = require('fs');
const path = require('path');

// Extract tags like #work, #todo_2026, #projet-x
const TAG_REGEX = /(?:^|\s)#([a-zA-Z0-9_\-\u00C0-\u017F]+)/g;

// Extract images matching markdown syntax ![alt](images/filename.png) or ![](images/filename.png)
const IMAGE_REGEX = /!\[.*?\]\((images\/[^\s)]+)\)/g;

function extractTags(content) {
  if (!content) return [];
  const tags = new Set();
  TAG_REGEX.lastIndex = 0;
  let match;
  while ((match = TAG_REGEX.exec(content)) !== null) {
    tags.add(match[1].toLowerCase());
  }
  return Array.from(tags).sort();
}

function extractImageFilenames(content) {
  if (!content) return [];
  const images = [];
  IMAGE_REGEX.lastIndex = 0;
  let match;
  while ((match = IMAGE_REGEX.exec(content)) !== null) {
    const relPath = match[1]; // e.g. "images/img_123.png"
    const basename = path.basename(relPath);
    if (basename) {
      images.push(basename);
    }
  }
  return images;
}

function formatDateId(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `${y}${m}${d}_${hh}${mm}${ss}`;
}

class NotesService {
  constructor(notesDir) {
    this.notesDir = notesDir;
    this.cache = new Map(); // filename -> { mtimeMs, size, note }
    this.ensureDir();
  }

  setNotesDir(newDir) {
    if (this.notesDir !== newDir) {
      this.notesDir = newDir;
      this.cache.clear();
    }
    this.ensureDir();
  }

  getImagesDir() {
    return path.join(this.notesDir, 'images');
  }

  ensureDir() {
    if (!fs.existsSync(this.notesDir)) {
      fs.mkdirSync(this.notesDir, { recursive: true });
    }
    const imagesDir = this.getImagesDir();
    if (!fs.existsSync(imagesDir)) {
      fs.mkdirSync(imagesDir, { recursive: true });
    }
  }

  sanitizeNoteFilename(filename) {
    if (!filename || typeof filename !== 'string') return '';
    return path.basename(filename.trim());
  }

  resolveUniqueFilename(desiredFilename) {
    const ext = path.extname(desiredFilename) || '.md';
    const base = desiredFilename.slice(0, desiredFilename.length - ext.length);
    let candidate = `${base}${ext}`;
    let counter = 2;

    while (fs.existsSync(path.join(this.notesDir, candidate))) {
      candidate = `${base} (${counter})${ext}`;
      counter++;
    }
    return candidate;
  }

  listNotes() {
    this.ensureDir();
    const files = fs.readdirSync(this.notesDir).filter(f => f.endsWith('.md'));
    const currentFilesSet = new Set(files);
    const notes = [];

    // Prune deleted files from cache
    for (const cachedFile of this.cache.keys()) {
      if (!currentFilesSet.has(cachedFile)) {
        this.cache.delete(cachedFile);
      }
    }

    for (const filename of files) {
      const fullPath = path.join(this.notesDir, filename);
      try {
        const stat = fs.statSync(fullPath);
        const cached = this.cache.get(filename);

        if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
          notes.push(cached.note);
          continue;
        }

        const content = fs.readFileSync(fullPath, 'utf-8');
        const tags = extractTags(content);
        const title = filename.replace(/\.md$/, '');

        const note = {
          id: filename,
          filename,
          title,
          tags,
          content,
          updatedAt: stat.mtimeMs,
          createdAt: stat.birthtimeMs || stat.ctimeMs
        };

        this.cache.set(filename, {
          mtimeMs: stat.mtimeMs,
          size: stat.size,
          note
        });
        notes.push(note);
      } catch (err) {
        console.error(`Failed to read note ${filename}:`, err);
      }
    }

    notes.sort((a, b) => b.updatedAt - a.updatedAt);
    return notes;
  }

  getNote(filename) {
    this.ensureDir();
    const safeFilename = this.sanitizeNoteFilename(filename);
    if (!safeFilename) return null;

    const fullPath = path.join(this.notesDir, safeFilename);
    if (!fs.existsSync(fullPath)) {
      this.cache.delete(safeFilename);
      return null;
    }

    const stat = fs.statSync(fullPath);
    const cached = this.cache.get(safeFilename);
    if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
      return cached.note;
    }

    const content = fs.readFileSync(fullPath, 'utf-8');
    const note = {
      id: safeFilename,
      filename: safeFilename,
      title: safeFilename.replace(/\.md$/, ''),
      tags: extractTags(content),
      content,
      updatedAt: stat.mtimeMs,
      createdAt: stat.birthtimeMs || stat.ctimeMs
    };

    this.cache.set(safeFilename, {
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      note
    });
    return note;
  }

  saveNote(filename, content, oldFilename = null, isNewNote = false) {
    this.ensureDir();
    let targetName = this.sanitizeNoteFilename(filename);
    if (!targetName) {
      targetName = `note_${formatDateId()}.md`;
    }
    if (!targetName.endsWith('.md')) {
      targetName += '.md';
    }

    const safeOldFilename = oldFilename ? this.sanitizeNoteFilename(oldFilename) : null;
    const isSameFileCaseInsensitive = Boolean(
      safeOldFilename && safeOldFilename.toLowerCase() === targetName.toLowerCase()
    );
    const isRenamingToDifferentFile = Boolean(
      safeOldFilename && !isSameFileCaseInsensitive && safeOldFilename !== targetName
    );

    // Prevent overwriting another existing note ONLY when creating a brand new note or renaming to a different filename
    if (isNewNote || isRenamingToDifferentFile) {
      if (fs.existsSync(path.join(this.notesDir, targetName))) {
        targetName = this.resolveUniqueFilename(targetName);
      }
    }

    const fullPath = path.join(this.notesDir, targetName);

    // Handle case-only rename on Windows seamlessly before writing
    if (isSameFileCaseInsensitive && safeOldFilename !== targetName) {
      const oldPath = path.join(this.notesDir, safeOldFilename);
      if (fs.existsSync(oldPath)) {
        try {
          fs.renameSync(oldPath, fullPath);
          this.cache.delete(safeOldFilename);
        } catch (err) {
          console.error(`Error renaming note case ${oldPath} -> ${fullPath}:`, err);
        }
      }
    }

    const safeContent = content || '';
    fs.writeFileSync(fullPath, safeContent, 'utf-8');

    // If file was renamed to a distinct filename, remove the previous file
    if (safeOldFilename && !isSameFileCaseInsensitive && safeOldFilename !== targetName) {
      const oldPath = path.join(this.notesDir, safeOldFilename);
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
          this.cache.delete(safeOldFilename);
        } catch (err) {
          console.error(`Error deleting old note file ${oldPath}:`, err);
        }
      }
    }

    const stat = fs.statSync(fullPath);
    const note = {
      id: targetName,
      filename: targetName,
      title: targetName.replace(/\.md$/, ''),
      tags: extractTags(safeContent),
      content: safeContent,
      updatedAt: stat.mtimeMs,
      createdAt: stat.birthtimeMs || stat.ctimeMs
    };

    this.cache.set(targetName, {
      mtimeMs: stat.mtimeMs,
      size: stat.size,
      note
    });

    return note;
  }

  saveImageBuffer(buffer, extension = 'png') {
    this.ensureDir();
    const cleanExt = (extension || 'png').replace(/[^a-zA-Z0-9]/g, '') || 'png';
    const filename = `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${cleanExt}`;
    const imagesDir = this.getImagesDir();
    const fullPath = path.join(imagesDir, filename);
    fs.writeFileSync(fullPath, buffer);
    return {
      filename,
      relativePath: `images/${filename}`,
      fullPath
    };
  }

  deleteNote(filename) {
    this.ensureDir();
    const safeFilename = this.sanitizeNoteFilename(filename);
    if (!safeFilename) return false;

    const fullPath = path.join(this.notesDir, safeFilename);
    if (!fs.existsSync(fullPath)) {
      this.cache.delete(safeFilename);
      return false;
    }

    // Read content before deleting to clean up referenced images
    try {
      const content = fs.readFileSync(fullPath, 'utf-8');
      const referencedImages = extractImageFilenames(content);

      if (referencedImages.length > 0) {
        // Check if other notes reference the same image before unlinking
        const allOtherNotes = this.listNotes().filter(n => n.filename !== safeFilename);
        const otherImagesInUse = new Set();
        allOtherNotes.forEach(n => {
          extractImageFilenames(n.content).forEach(img => otherImagesInUse.add(img));
        });

        const imagesDir = this.getImagesDir();
        for (const imgName of referencedImages) {
          if (!otherImagesInUse.has(imgName)) {
            const imgPath = path.join(imagesDir, path.basename(imgName));
            if (fs.existsSync(imgPath)) {
              try {
                fs.unlinkSync(imgPath);
                console.log(`Cleaned up unused image: ${imgPath}`);
              } catch (err) {
                console.error(`Failed to delete image ${imgPath}:`, err);
              }
            }
          }
        }
      }
    } catch (err) {
      console.error('Error checking images during note deletion:', err);
    }

    fs.unlinkSync(fullPath);
    this.cache.delete(safeFilename);
    return true;
  }
}

module.exports = {
  NotesService,
  extractTags,
  extractImageFilenames,
  formatDateId
};
