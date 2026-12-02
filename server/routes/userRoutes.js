const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { uploadAvatar } = require('../middleware/upload');
const {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
  updateMyProfile,
  updateAvatar,
} = require('../controllers/userController');

router.use(protect);

router.put('/profile', updateMyProfile);
router.put('/avatar', uploadAvatar.single('avatar'), updateAvatar);

router.route('/').get(authorize('admin'), getAllUsers);
router
  .route('/:id')
  .get(authorize('admin'), getUserById)
  .put(authorize('admin'), updateUser)
  .delete(authorize('admin'), deleteUser);

module.exports = router;
