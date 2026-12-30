const router = require('express').Router();
const auth = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');
const upload = require('../middleware/upload');
const authController = require('../controllers/authController');
const userController = require('../controllers/userController');
const courseController = require('../controllers/courseController');
const documentController = require('../controllers/documentController');
const dashboardController = require('../controllers/dashboardController');
const resourceController = require('../controllers/domainController');

router.use(auth.protect);

router.get('/dashboard', asyncHandler(dashboardController.summary));
router.get('/activity', asyncHandler(dashboardController.activity));
router.get('/users/me', asyncHandler(authController.me));
router.patch('/users/me/profile', asyncHandler(userController.updateProfile));
router.get('/users', auth.requireRole('admin'), asyncHandler(userController.list));
router.post('/users', auth.requireRole('admin'), asyncHandler(userController.create));
router.patch('/users/:id', auth.requireRole('admin'), asyncHandler(userController.update));

router.get('/courses', asyncHandler(courseController.list));
router.post('/courses', auth.requireRole('admin', 'instructor'), asyncHandler(courseController.create));
router.post('/courses/:id/enroll', auth.requireRole('student'), asyncHandler(courseController.enroll));
router.get('/courses/:id/students', auth.requireRole('admin', 'instructor'), asyncHandler(courseController.students));
router.patch('/courses/:id', auth.requireRole('admin', 'instructor'), asyncHandler(courseController.update));
router.delete('/courses/:id', auth.requireRole('admin', 'instructor'), asyncHandler(courseController.remove));

router.get('/documents', asyncHandler(documentController.list));
router.post('/documents', auth.requireRole('admin', 'instructor'), upload.single('file'), asyncHandler(documentController.create));
router.get('/documents/:id/view', asyncHandler(documentController.view));
router.get('/documents/:id/download', asyncHandler(documentController.download));
router.patch('/documents/:id', auth.requireRole('admin', 'instructor'), upload.single('file'), asyncHandler(documentController.update));
router.delete('/documents/:id', auth.requireRole('admin', 'instructor'), asyncHandler(documentController.remove));

router.get('/resources', asyncHandler(resourceController.list));
router.post('/resources', asyncHandler(resourceController.create));

module.exports = router;
