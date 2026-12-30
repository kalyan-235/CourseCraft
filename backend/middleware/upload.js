const multer = require('multer');

const allowedExtensions = new Set(['.pdf', '.ppt', '.pptx', '.doc', '.docx']);
const allowedMimeTypes = new Set([
  'application/pdf',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]);

module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    const extension = require('path').extname(file.originalname).toLowerCase();
    if (!allowedExtensions.has(extension) || !allowedMimeTypes.has(file.mimetype)) {
      const error = new Error('Upload a PDF, PPT, PPTX, DOC or DOCX file');
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  }
});
