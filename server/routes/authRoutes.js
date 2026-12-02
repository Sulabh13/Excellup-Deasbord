const express = require('express');
const router = express.Router();
const {
  register, login, logout, getMe,
  forgotPassword, resetPassword, changePassword,
} = require('../controllers/authController');
const { protect, authorize } = require('../middleware/auth');

router.post('/register', protect, authorize('admin'), register); // admin creates users
router.post('/login', login);
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);
router.post('/forgot-password', forgotPassword);
router.put('/reset-password/:resetToken', resetPassword);
router.put('/change-password', protect, changePassword);

module.exports = router;

