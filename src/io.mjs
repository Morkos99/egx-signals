// إدخال/إخراج آمن: الكتابة دائمًا على ملف مؤقت ثم نقل.
import fs from 'node:fs';
import path from 'node:path';

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

/** يقرأ نص، ويرجع null لو الملف غير موجود. */
export function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err && err.code === 'ENOENT') return null;
    throw err;
  }
}

export function readJson(file, fallback = null) {
  const txt = readText(file);
  if (txt === null) return fallback;
  try {
    return JSON.parse(txt);
  } catch {
    return fallback;
  }
}

export function exists(file) {
  try {
    fs.accessSync(file);
    return true;
  } catch {
    return false;
  }
}

/**
 * كتابة ذرية. يرفض النص الفاضي حتى لا نمحو آخر نتيجة سليمة.
 * يكتب في نفس المجلد (نفس الجهاز) ثم rename.
 */
export function writeAtomic(file, content) {
  if (typeof content !== 'string' || content.trim() === '') {
    throw new Error('رفض كتابة ملف فاضي: ' + file);
  }
  const dir = path.dirname(file);
  ensureDir(dir);
  const tmp = path.join(
    dir,
    '.' + path.basename(file) + '.' + process.pid + '.' + Math.random().toString(36).slice(2) + '.tmp'
  );
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, content, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  try {
    fs.renameSync(tmp, file);
  } catch (err) {
    try {
      fs.unlinkSync(tmp);
    } catch {
      /* ignore */
    }
    throw err;
  }
  return file;
}

export function writeJsonAtomic(file, obj) {
  return writeAtomic(file, JSON.stringify(obj, null, 2) + '\n');
}

/** نسخة احتياطية بسيطة قبل الكتابة فوق نتيجة سليمة. */
export function backup(file) {
  if (!exists(file)) return null;
  const dst = file + '.bak';
  try {
    fs.copyFileSync(file, dst);
    return dst;
  } catch {
    return null;
  }
}
