const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure uploads directory exists
const uploadDir = 'uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// File filter
const fileFilter = (req, file, cb) => {
  // Accept video files
  const videoTypes = ['video/mp4', 'video/mkv', 'video/avi', 'video/mov', 'video/wmv'];
  
  // Accept image files
  const imageTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/gif', 'image/webp'];
  
  if (videoTypes.includes(file.mimetype) || imageTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only video and image files are allowed'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024 * 1024 // 5GB default
  }
});

// Export middleware
const uploadVideo = upload.single('video');
const uploadThumbnail = upload.single('thumbnail');
const uploadChunk = upload.single('chunk');
const uploadMultiple = upload.array('files', 10);

module.exports = {
  uploadVideo,
  uploadThumbnail,
  uploadChunk,
  uploadMultiple
};