const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config();

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const TeacherProfile = require('../models/TeacherProfile');
const Course = require('../models/Course');
const Subject = require('../models/Subject');
const Batch = require('../models/Batch');
const Enrollment = require('../models/Enrollment');
const Attendance = require('../models/Attendance');
const MCQTest = require('../models/MCQTest');
const Question = require('../models/Question');
const TestAttempt = require('../models/TestAttempt');
const OnlineCourse = require('../models/OnlineCourse');
const CourseCategory = require('../models/CourseCategory');
const CourseModule = require('../models/CourseModule');
const VideoLecture = require('../models/VideoLecture');
const LectureProgress = require('../models/LectureProgress');
const Assignment = require('../models/Assignment');
const AssignmentSubmission = require('../models/AssignmentSubmission');
const FeeStructure = require('../models/FeeStructure');
const StudentFee = require('../models/StudentFee');
const FeePayment = require('../models/FeePayment');
const BranchProject = require('../models/BranchProject');
const IncomeTransaction = require('../models/IncomeTransaction');
const Expense = require('../models/Expense');
const DoubtQuery = require('../models/DoubtQuery');
const Announcement = require('../models/Announcement');
const StudyMaterial = require('../models/StudyMaterial');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/excellup';

const seed = async () => {
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log('Connected to MongoDB');

  await Promise.all([
    User.deleteMany({}),
    StudentProfile.deleteMany({}),
    TeacherProfile.deleteMany({}),
    Course.deleteMany({}),
    Subject.deleteMany({}),
    Batch.deleteMany({}),
    Enrollment.deleteMany({}),
    Attendance.deleteMany({}),
    MCQTest.deleteMany({}),
    Question.deleteMany({}),
    TestAttempt.deleteMany({}),
    OnlineCourse.deleteMany({}),
    CourseCategory.deleteMany({}),
    CourseModule.deleteMany({}),
    VideoLecture.deleteMany({}),
    LectureProgress.deleteMany({}),
    Assignment.deleteMany({}),
    AssignmentSubmission.deleteMany({}),
    FeeStructure.deleteMany({}),
    StudentFee.deleteMany({}),
    FeePayment.deleteMany({}),
    BranchProject.deleteMany({}),
    IncomeTransaction.deleteMany({}),
    Expense.deleteMany({}),
    DoubtQuery.deleteMany({}),
    Announcement.deleteMany({}),
    StudyMaterial.deleteMany({}),
    Notification.deleteMany({}),
    ActivityLog.deleteMany({}),
  ]);
  console.log('Cleared existing database collections');

  const yy = String(new Date().getFullYear()).slice(-2);
  const now = new Date();
  const daysFromNow = (d) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);

  // 1. Admin & Teachers
  const admin = await User.create({
    name: 'Excellup Admin',
    email: 'admin@excellup.com',
    password: 'Admin@123',
    role: 'admin',
    isActive: true,
  });

  const teacherHash = await bcrypt.hash('Teacher@123', 12);
  const [t1, t2] = await User.insertMany([
    { name: 'Rahul Sharma', email: 'teacher@excellup.com', password: teacherHash, role: 'teacher', isActive: true },
    { name: 'Priya Verma', email: 'teacher2@excellup.com', password: teacherHash, role: 'teacher', isActive: true },
  ]);

  // 2. Courses (offline, online, hybrid)
  const [mernCourse, pyCourse, csfCourse] = await Course.insertMany([
    {
      name: 'MERN Stack Development',
      code: 'MERN-101',
      description: 'Full-stack React, Node.js, Express & MongoDB engineering program',
      duration: '6 Months',
      fees: 24000,
      deliveryMode: 'hybrid',
      isActive: true,
    },
    {
      name: 'Python Programming',
      code: 'PYTH-101',
      description: 'Python fundamentals, OOP, data handling & automation',
      duration: '3 Months',
      fees: 15000,
      deliveryMode: 'online',
      isActive: true,
    },
    {
      name: 'Computer Science Fundamentals',
      code: 'CSF-101',
      description: 'C/C++, DSA foundations & core computing concepts',
      duration: '1 Year',
      fees: 18000,
      deliveryMode: 'offline',
      isActive: true,
    },
  ]);

  // 3. Subjects
  const [reactSub, nodeSub, pySub, dsaSub] = await Subject.insertMany([
    { name: 'React.js Frontend', code: 'REACT-101', course: mernCourse._id, description: 'Components, hooks, routing & state', isActive: true },
    { name: 'Node & Express APIs', code: 'NODE-101', course: mernCourse._id, description: 'REST APIs, JWT auth & Mongoose', isActive: true },
    { name: 'Core Python & OOP', code: 'PYTH-101', course: pyCourse._id, description: 'Syntax, functions, OOP & modules', isActive: true },
    { name: 'DSA Foundations', code: 'DSA-101', course: csfCourse._id, description: 'Arrays, stacks, trees & algorithms', isActive: true },
  ]);

  // 4. Batches (<COURSE>-<MMM>-<YYYY>)
  const [mernApr, mernDec, pythDec] = await Batch.insertMany([
    {
      name: 'MERN April 2026',
      batchCode: 'MERN-APR-2026',
      course: mernCourse._id,
      subject: reactSub._id,
      teacher: t1._id,
      scheduleDays: ['Mon', 'Wed', 'Fri'],
      startTimeSlot: '10:00',
      endTimeSlot: '12:00',
      schedule: 'Mon, Wed, Fri • 10:00 - 12:00',
      startDate: daysFromNow(-60),
      endDate: daysFromNow(120),
      maxStudents: 35,
      isActive: true,
    },
    {
      name: 'MERN December 2026',
      batchCode: 'MERN-DEC-2026',
      course: mernCourse._id,
      subject: nodeSub._id,
      teacher: t1._id,
      scheduleDays: ['Tue', 'Thu', 'Sat'],
      startTimeSlot: '18:00',
      endTimeSlot: '20:00',
      schedule: 'Tue, Thu, Sat • 18:00 - 20:00',
      startDate: daysFromNow(-10),
      endDate: daysFromNow(170),
      maxStudents: 35,
      isActive: true,
    },
    {
      name: 'Python December 2026',
      batchCode: 'PYTH-DEC-2026',
      course: pyCourse._id,
      subject: pySub._id,
      teacher: t2._id,
      scheduleDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      startTimeSlot: '16:00',
      endTimeSlot: '17:30',
      schedule: 'Mon, Tue, Wed, Thu, Fri • 16:00 - 17:30',
      startDate: daysFromNow(-15),
      endDate: daysFromNow(75),
      maxStudents: 40,
      isActive: true,
    },
  ]);

  await TeacherProfile.insertMany([
    {
      user: t1._id,
      phone: '9876500001',
      qualification: 'B.Tech CSE',
      experience: 6,
      salary: 45000,
      salaryType: 'monthly',
      assignedBatches: [mernApr._id, mernDec._id],
      subjects: [reactSub._id, nodeSub._id],
      joiningDate: new Date('2024-01-10'),
      status: 'active',
    },
    {
      user: t2._id,
      phone: '9876500002',
      qualification: 'MCA',
      experience: 4,
      salary: 38000,
      salaryType: 'monthly',
      assignedBatches: [pythDec._id],
      subjects: [pySub._id, dsaSub._id],
      joiningDate: new Date('2024-07-01'),
      status: 'active',
    },
  ]);

  // 5. Students using new EX<YY><COURSE><0001> IDs & learningMode flags
  const studentSeeds = [
    { name: 'Aarav Joshi', email: 'student@excellup.com', studentId: `EX${yy}MERN0001`, course: mernCourse._id, batch: mernApr._id, learningMode: 'offline' },
    { name: 'Sneha Patel', email: 'student2@excellup.com', studentId: `EX${yy}MERN0002`, course: mernCourse._id, batch: mernApr._id, learningMode: 'hybrid' },
    { name: 'Rohit Kumar', email: 'student3@excellup.com', studentId: `EX${yy}MERN0003`, course: mernCourse._id, batch: mernDec._id, learningMode: 'online' },
    { name: 'Ananya Singh', email: 'student4@excellup.com', studentId: `EX${yy}PYTH0001`, course: pyCourse._id, batch: pythDec._id, learningMode: 'online' },
    { name: 'Vikram Das', email: 'student5@excellup.com', studentId: `EX${yy}PYTH0002`, course: pyCourse._id, batch: pythDec._id, learningMode: 'offline' },
  ];

  const createdStudents = [];
  for (let i = 0; i < studentSeeds.length; i++) {
    const s = studentSeeds[i];
    const u = await User.create({
      name: s.name,
      email: s.email,
      password: 'Student@123',
      role: 'student',
      studentId: s.studentId,
      isActive: true,
    });
    await StudentProfile.create({
      user: u._id,
      studentId: s.studentId,
      course: s.course,
      batch: s.batch,
      learningMode: s.learningMode,
      phone: `987651000${i + 1}`,
      enrollmentDate: daysFromNow(-30 + i * 3),
      status: 'active',
    });
    await Enrollment.create({
      student: u._id,
      batch: s.batch,
      enrollmentDate: daysFromNow(-30 + i * 3),
      status: 'active',
    });
    createdStudents.push({ user: u, seed: s });
  }

  const [stu1, stu2, stu3, stu4, stu5] = createdStudents;

  // 6. Attendance records (last 6 weekdays)
  const attStatuses = ['present', 'present', 'present', 'late', 'absent'];
  for (let d = 1; d <= 6; d++) {
    const date = daysFromNow(-d);
    date.setHours(0, 0, 0, 0);
    for (let i = 0; i < createdStudents.length; i++) {
      await Attendance.create({
        student: createdStudents[i].user._id,
        batch: createdStudents[i].seed.batch,
        date,
        status: attStatuses[(d + i) % attStatuses.length],
        markedBy: createdStudents[i].seed.batch.equals(pythDec._id) ? t2._id : t1._id,
      });
    }
  }

  // 7. LMS Categories, OnlineCourses, Modules, VideoLectures, Progress & Module-wise Assignments
  const [webCat, progCat] = await CourseCategory.insertMany([
    { name: 'Web Development', description: 'MERN Stack, Frontend & REST APIs', icon: 'Code' },
    { name: 'Programming Languages', description: 'Python, C++, Problem Solving', icon: 'Terminal' },
  ]);

  const mernOnline = await OnlineCourse.create({
    title: 'Mastering MERN Stack 2026',
    description: 'Step-by-step full-stack curriculum mapped to MERN batches.',
    thumbnail: 'https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=800&auto=format&fit=crop&q=60',
    category: webCat._id,
    categoryName: webCat.name,
    level: 'Intermediate',
    teacher: t1._id,
    duration: '40 hours',
    price: 9000,
    courseType: 'Paid',
    status: 'published',
    assignedBatches: [mernApr._id, mernDec._id],
    enrolledStudents: [stu1.user._id, stu2.user._id, stu3.user._id],
  });

  const pyOnline = await OnlineCourse.create({
    title: 'Python Zero to Hero (Free Track)',
    description: 'Interactive Python basics, functions, OOP, and scripting.',
    thumbnail: 'https://images.unsplash.com/photo-1526379095098-d400fd0bf935?w=800&auto=format&fit=crop&q=60',
    category: progCat._id,
    categoryName: progCat.name,
    level: 'Beginner',
    teacher: t2._id,
    duration: '20 hours',
    price: 0,
    courseType: 'Free',
    status: 'published',
    assignedBatches: [pythDec._id],
    enrolledStudents: [stu4.user._id, stu5.user._id],
  });

  const [mMod1, mMod2, mMod3] = await CourseModule.insertMany([
    { course: mernOnline._id, title: 'React 19 Fundamentals', description: 'JSX, Components, Props & State', order: 1 },
    { course: mernOnline._id, title: 'Hooks, Routing & Forms', description: 'useEffect, React Router & Hook Form', order: 2 },
    { course: mernOnline._id, title: 'Node.js, Express & MongoDB', description: 'REST APIs, JWT Auth & Mongoose Schemas', order: 3 },
  ]);

  const [pMod1, pMod2] = await CourseModule.insertMany([
    { course: pyOnline._id, title: 'Python Syntax & Control Flow', description: 'Variables, loops, conditionals', order: 1 },
    { course: pyOnline._id, title: 'Functions, Dicts & OOP', description: 'Modular code & classes', order: 2 },
  ]);

  const [mLec1, mLec2, mLec3, mLec4, mLec5, mLec6] = await VideoLecture.insertMany([
    { course: mernOnline._id, module: mMod1._id, title: 'JSX & Reusable Components', videoType: 'youtube', videoUrl: 'https://www.youtube.com/watch?v=SqcY0GlETPk', duration: '25 mins', durationMinutes: 25, order: 1 },
    { course: mernOnline._id, module: mMod1._id, title: 'Props, Events & State Basics', videoType: 'youtube', videoUrl: 'https://www.youtube.com/watch?v=O6P86uwfdR0', duration: '30 mins', durationMinutes: 30, order: 2 },
    { course: mernOnline._id, module: mMod2._id, title: 'useEffect & Data Fetching', videoType: 'youtube', videoUrl: 'https://www.youtube.com/watch?v=0ZJgIjIuY7U', duration: '28 mins', durationMinutes: 28, order: 1 },
    { course: mernOnline._id, module: mMod2._id, title: 'React Router v6 Protected Routes', videoType: 'youtube', videoUrl: 'https://www.youtube.com/watch?v=Ul3y1LXxzdU', duration: '32 mins', durationMinutes: 32, order: 2 },
    { course: mernOnline._id, module: mMod3._id, title: 'Express Server & REST Design', videoType: 'youtube', videoUrl: 'https://www.youtube.com/watch?v=Oe421EPjeBE', duration: '45 mins', durationMinutes: 45, order: 1 },
    { course: mernOnline._id, module: mMod3._id, title: 'MongoDB Schemas & JWT Security', videoType: 'youtube', videoUrl: 'https://www.youtube.com/watch?v=mbsmsi7l3r4', duration: '40 mins', durationMinutes: 40, order: 2 },
  ]);

  const [pLec1] = await VideoLecture.insertMany([
    { course: pyOnline._id, module: pMod1._id, title: 'Variables, Loops & Conditions', videoType: 'youtube', videoUrl: 'https://www.youtube.com/watch?v=rfscVS0vtbw', duration: '30 mins', durationMinutes: 30, order: 1 },
    { course: pyOnline._id, module: pMod2._id, title: 'Python Functions & Dictionaries', videoType: 'youtube', videoUrl: 'https://www.youtube.com/watch?v=daefaLgNkw0', duration: '35 mins', durationMinutes: 35, order: 1 },
  ]);

  // Mark Module 1 complete & Module 2 in-progress for stu1 so Candy Crush Roadmap shows Completed -> Current -> Upcoming!
  await LectureProgress.insertMany([
    { student: stu1.user._id, course: mernOnline._id, lecture: mLec1._id, isCompleted: true, completedAt: daysFromNow(-7) },
    { student: stu1.user._id, course: mernOnline._id, lecture: mLec2._id, isCompleted: true, completedAt: daysFromNow(-6) },
    { student: stu1.user._id, course: mernOnline._id, lecture: mLec3._id, isCompleted: true, completedAt: daysFromNow(-2) },
    { student: stu4.user._id, course: pyOnline._id, lecture: pLec1._id, isCompleted: true, completedAt: daysFromNow(-1) },
  ]);

  const [asgMod1, asgMod2, asgPy1] = await Assignment.insertMany([
    {
      course: mernOnline._id,
      batch: mernApr._id,
      module: mMod1._id,
      teacher: t1._id,
      title: 'Build Interactive Task Tracker Component',
      instructions: 'Create a reusable React Task Tracker using useState and Tailwind CSS.',
      maxMarks: 50,
      deadline: daysFromNow(-3),
    },
    {
      course: mernOnline._id,
      batch: mernApr._id,
      module: mMod2._id,
      teacher: t1._id,
      title: 'Multi-Page Student Dashboard Routing',
      instructions: 'Implement nested routes with React Router and live search filtering.',
      maxMarks: 50,
      deadline: daysFromNow(5),
    },
    {
      course: pyOnline._id,
      batch: pythDec._id,
      module: pMod1._id,
      teacher: t2._id,
      title: 'Python Expense Calculator CLI',
      instructions: 'Build a CLI loop menu calculating monthly income vs expenses.',
      maxMarks: 40,
      deadline: daysFromNow(4),
    },
  ]);

  await AssignmentSubmission.create({
    assignment: asgMod1._id,
    student: stu1.user._id,
    submissionText: 'Submitted React Task Tracker with add/toggle/delete filters.',
    status: 'Evaluated',
    marksObtained: 46,
    feedback: 'Clean component decomposition and responsive layout!',
    submittedAt: daysFromNow(-4),
    evaluatedAt: daysFromNow(-2),
  });

  // 8. MCQ Tests, Questions & Sample Attempts (both unpublished & published)
  const liveTestMern = await MCQTest.create({
    title: 'MERN Stack Live Quiz (Week 2)',
    description: 'Active assessment covering React Hooks & Express Middleware.',
    subject: reactSub._id,
    batch: mernApr._id,
    batches: [mernApr._id, mernDec._id],
    createdBy: t1._id,
    totalQuestions: 4,
    duration: 25,
    totalMarks: 8,
    passingPercentage: 50,
    startTime: daysFromNow(-1),
    endTime: daysFromNow(7),
    instructions: '1. Four MCQs worth 2 marks each.\n2. Marks are revealed once published.',
    status: 'active',
    isResultPublished: false,
  });

  const upcomingTestMern = await MCQTest.create({
    title: 'Node & MongoDB Aggregation Test',
    description: 'Upcoming scheduled assessment for MERN batches.',
    subject: nodeSub._id,
    batch: mernApr._id,
    batches: [mernApr._id, mernDec._id],
    createdBy: t1._id,
    totalQuestions: 2,
    duration: 30,
    totalMarks: 4,
    passingPercentage: 50,
    startTime: daysFromNow(2),
    endTime: daysFromNow(9),
    status: 'scheduled',
    isResultPublished: false,
  });

  const publishedTestMern = await MCQTest.create({
    title: 'React Basics Checkpoint (Published)',
    description: 'Completed checkpoint with published answer key.',
    subject: reactSub._id,
    batch: mernApr._id,
    batches: [mernApr._id],
    createdBy: t1._id,
    totalQuestions: 3,
    duration: 15,
    totalMarks: 6,
    passingPercentage: 50,
    startTime: daysFromNow(-10),
    endTime: daysFromNow(-2),
    status: 'completed',
    isResultPublished: true,
  });

  const liveTestPy = await MCQTest.create({
    title: 'Python Core Fundamentals Quiz',
    description: 'Active MCQ assessment for Python December 2026 batch.',
    subject: pySub._id,
    batch: pythDec._id,
    batches: [pythDec._id],
    createdBy: t2._id,
    totalQuestions: 3,
    duration: 20,
    totalMarks: 6,
    passingPercentage: 50,
    startTime: daysFromNow(-1),
    endTime: daysFromNow(7),
    status: 'active',
    isResultPublished: false,
  });

  const liveQs = await Question.insertMany([
    {
      test: liveTestMern._id,
      questionText: 'Which React hook is used for managing local component state?',
      options: [
        { text: 'useEffect', isCorrect: false },
        { text: 'useState', isCorrect: true },
        { text: 'useNavigate', isCorrect: false },
        { text: 'useParams', isCorrect: false },
      ],
      explanation: 'useState returns a stateful value and a setter function.',
      marks: 2,
      order: 1,
    },
    {
      test: liveTestMern._id,
      questionText: 'Which HTTP status code indicates an unauthenticated request?',
      options: [
        { text: '200', isCorrect: false },
        { text: '404', isCorrect: false },
        { text: '401', isCorrect: true },
        { text: '500', isCorrect: false },
      ],
      explanation: '401 Unauthorized indicates missing or invalid authentication.',
      marks: 2,
      order: 2,
    },
    {
      test: liveTestMern._id,
      questionText: 'In Express, which argument passes control to the next middleware?',
      options: [
        { text: 'next()', isCorrect: true },
        { text: 'res.end()', isCorrect: false },
        { text: 'req.skip()', isCorrect: false },
        { text: 'forward()', isCorrect: false },
      ],
      explanation: 'Calling next() invokes the next middleware function in the stack.',
      marks: 2,
      order: 3,
    },
    {
      test: liveTestMern._id,
      questionText: 'Which Mongoose method creates a unique index on a field?',
      options: [
        { text: 'required: true', isCorrect: false },
        { text: 'unique: true', isCorrect: true },
        { text: 'trim: true', isCorrect: false },
        { text: 'sparse: false', isCorrect: false },
      ],
      explanation: 'Setting unique: true instructs MongoDB to enforce unique values.',
      marks: 2,
      order: 4,
    },
  ]);

  await Question.insertMany([
    {
      test: upcomingTestMern._id,
      questionText: 'Which MongoDB aggregation stage filters documents?',
      options: [{ text: '$group', isCorrect: false }, { text: '$match', isCorrect: true }, { text: '$sort', isCorrect: false }, { text: '$project', isCorrect: false }],
      marks: 2,
      order: 1,
    },
    {
      test: upcomingTestMern._id,
      questionText: 'Which operator computes a sum inside $group?',
      options: [{ text: '$sum', isCorrect: true }, { text: '$addFields', isCorrect: false }, { text: '$count', isCorrect: false }, { text: '$push', isCorrect: false }],
      marks: 2,
      order: 2,
    },
  ]);

  const pubQs = await Question.insertMany([
    {
      test: publishedTestMern._id,
      questionText: 'What does JSX stand for?',
      options: [{ text: 'JavaScript XML', isCorrect: true }, { text: 'JSON Extension', isCorrect: false }, { text: 'Java Syntax', isCorrect: false }, { text: 'None', isCorrect: false }],
      explanation: 'JSX stands for JavaScript XML.',
      marks: 2,
      order: 1,
    },
    {
      test: publishedTestMern._id,
      questionText: 'Which prop gives list items a stable identity in React?',
      options: [{ text: 'id', isCorrect: false }, { text: 'ref', isCorrect: false }, { text: 'key', isCorrect: true }, { text: 'index', isCorrect: false }],
      explanation: 'React uses the key prop to reconcile list changes efficiently.',
      marks: 2,
      order: 2,
    },
    {
      test: publishedTestMern._id,
      questionText: 'Vite runs the frontend dev server on which default port?',
      options: [{ text: '3000', isCorrect: false }, { text: '5173', isCorrect: true }, { text: '8080', isCorrect: false }, { text: '4200', isCorrect: false }],
      explanation: 'Vite defaults to port 5173.',
      marks: 2,
      order: 3,
    },
  ]);

  await Question.insertMany([
    {
      test: liveTestPy._id,
      questionText: 'Which keyword defines a function in Python?',
      options: [{ text: 'func', isCorrect: false }, { text: 'def', isCorrect: true }, { text: 'function', isCorrect: false }, { text: 'lambda', isCorrect: false }],
      marks: 2,
      order: 1,
    },
    {
      test: liveTestPy._id,
      questionText: 'Which data structure stores key-value pairs in Python?',
      options: [{ text: 'list', isCorrect: false }, { text: 'tuple', isCorrect: false }, { text: 'dict', isCorrect: true }, { text: 'set', isCorrect: false }],
      marks: 2,
      order: 2,
    },
    {
      test: liveTestPy._id,
      questionText: 'What is len("Excellup")?',
      options: [{ text: '7', isCorrect: false }, { text: '8', isCorrect: true }, { text: '9', isCorrect: false }, { text: '6', isCorrect: false }],
      marks: 2,
      order: 3,
    },
  ]);

  // Student attempts: published (stu1) & unpublished (stu2) so Admin Academic Reports + gating can both be tested immediately
  await TestAttempt.create([
    {
      test: publishedTestMern._id,
      student: stu1.user._id,
      startTime: daysFromNow(-5),
      submitTime: daysFromNow(-5),
      answers: [
        { question: pubQs[0]._id, selectedOption: 0, isCorrect: true, marksAwarded: 2 },
        { question: pubQs[1]._id, selectedOption: 1, isCorrect: false, marksAwarded: 0 },
        { question: pubQs[2]._id, selectedOption: 1, isCorrect: true, marksAwarded: 2 },
      ],
      totalMarks: 6,
      obtainedMarks: 4,
      percentage: 66.67,
      isPassed: true,
      status: 'submitted',
    },
    {
      test: liveTestMern._id,
      student: stu2.user._id,
      startTime: daysFromNow(-1),
      submitTime: daysFromNow(-1),
      answers: [
        { question: liveQs[0]._id, selectedOption: 1, isCorrect: true, marksAwarded: 2 },
        { question: liveQs[1]._id, selectedOption: 2, isCorrect: true, marksAwarded: 2 },
        { question: liveQs[2]._id, selectedOption: 0, isCorrect: true, marksAwarded: 2 },
        { question: liveQs[3]._id, selectedOption: 0, isCorrect: false, marksAwarded: 0 },
      ],
      totalMarks: 8,
      obtainedMarks: 6,
      percentage: 75,
      isPassed: true,
      status: 'submitted',
    },
  ]);

  // 9. Multi-Branch Finance, Fees & Passbook Ledger
  await FeeStructure.insertMany([
    { course: mernCourse._id, courseName: mernCourse.name, totalFees: 24000, admissionFee: 2000, registrationFee: 500, installmentOptions: 3 },
    { course: pyCourse._id, courseName: pyCourse.name, totalFees: 15000, admissionFee: 1000, registrationFee: 500, installmentOptions: 2 },
    { course: csfCourse._id, courseName: csfCourse.name, totalFees: 18000, admissionFee: 1500, registrationFee: 500, installmentOptions: 2 },
  ]);

  const sf1 = await StudentFee.create({
    student: stu1.user._id,
    course: mernCourse._id,
    batch: mernApr._id,
    totalCourseFees: 24000,
    discount: 2000,
    finalPayable: 22000,
    amountPaid: 14000,
    remainingBalance: 8000,
    dueDate: daysFromNow(15),
    paymentStatus: 'Partially Paid',
    installmentSchedule: [
      { installmentNo: 1, title: 'Installment 1', amount: 14000, dueDate: daysFromNow(-30), status: 'Paid', paidDate: daysFromNow(-30) },
      { installmentNo: 2, title: 'Installment 2', amount: 8000, dueDate: daysFromNow(15), status: 'Pending' },
    ],
  });

  const sf2 = await StudentFee.create({
    student: stu2.user._id,
    course: mernCourse._id,
    batch: mernApr._id,
    totalCourseFees: 24000,
    discount: 0,
    finalPayable: 24000,
    amountPaid: 24000,
    remainingBalance: 0,
    dueDate: daysFromNow(-20),
    paymentStatus: 'Paid',
  });

  await StudentFee.create({
    student: stu4.user._id,
    course: pyCourse._id,
    batch: pythDec._id,
    totalCourseFees: 15000,
    discount: 0,
    finalPayable: 15000,
    amountPaid: 0,
    remainingBalance: 15000,
    dueDate: daysFromNow(7),
    paymentStatus: 'Pending',
  });

  const [fp1, fp2] = await FeePayment.insertMany([
    {
      receiptNumber: `EXC-REC-${new Date().getFullYear()}-0001`,
      student: stu1.user._id,
      studentFee: sf1._id,
      course: mernCourse._id,
      batch: mernApr._id,
      amountPaid: 14000,
      previousPaid: 0,
      remainingBalance: 8000,
      paymentDate: daysFromNow(-30),
      paymentMode: 'UPI',
      collectedBy: admin._id,
    },
    {
      receiptNumber: `EXC-REC-${new Date().getFullYear()}-0002`,
      student: stu2.user._id,
      studentFee: sf2._id,
      course: mernCourse._id,
      batch: mernApr._id,
      amountPaid: 24000,
      previousPaid: 0,
      remainingBalance: 0,
      paymentDate: daysFromNow(-20),
      paymentMode: 'Bank Transfer',
      collectedBy: admin._id,
    },
  ]);

  const [projClient, projLecture, projVideo, projOnline] = await BranchProject.insertMany([
    {
      branch: 'Client Project',
      title: 'Balaghat School Portal & Attendance App',
      partyName: 'Sunrise Public School',
      agreedAmount: 65000,
      receivedAmount: 35000,
      pendingAmount: 30000,
      status: 'Partially Paid',
      projectDate: daysFromNow(-18),
      dueDate: daysFromNow(20),
      createdBy: admin._id,
    },
    {
      branch: 'Guest Lecture',
      title: 'Full-Stack Career & AI Bootcamp Workshop',
      partyName: 'Govt. Engineering College',
      agreedAmount: 20000,
      receivedAmount: 20000,
      pendingAmount: 0,
      status: 'Paid',
      projectDate: daysFromNow(-12),
      createdBy: admin._id,
    },
    {
      branch: 'Video Media',
      title: 'Coaching Promo & Course Trailer Shoot',
      partyName: 'Local EdTech Partner',
      agreedAmount: 18000,
      receivedAmount: 10000,
      pendingAmount: 8000,
      status: 'Partially Paid',
      projectDate: daysFromNow(-8),
      dueDate: daysFromNow(10),
      createdBy: admin._id,
    },
    {
      branch: 'Online Learning',
      title: 'MERN Recorded Cohort Bundle (Batch Q2)',
      partyName: 'Online Subscribers',
      agreedAmount: 27000,
      receivedAmount: 27000,
      pendingAmount: 0,
      status: 'Paid',
      projectDate: daysFromNow(-5),
      createdBy: admin._id,
    },
  ]);

  await IncomeTransaction.insertMany([
    {
      transactionId: fp1.receiptNumber,
      source: 'Student Course Fees',
      branch: 'Coaching',
      partyName: stu1.user.name,
      amount: 14000,
      date: daysFromNow(-30),
      paymentMode: 'UPI',
      referenceId: fp1._id,
      student: stu1.user._id,
      description: 'Coaching Fee Installment 1 - MERN Stack',
      recordedBy: admin._id,
    },
    {
      transactionId: fp2.receiptNumber,
      source: 'Student Course Fees',
      branch: 'Coaching',
      partyName: stu2.user.name,
      amount: 24000,
      date: daysFromNow(-20),
      paymentMode: 'Bank Transfer',
      referenceId: fp2._id,
      student: stu2.user._id,
      description: 'Full Coaching Fee - MERN Stack',
      recordedBy: admin._id,
    },
    {
      transactionId: 'BR-CLIENT-001',
      source: 'Client Project',
      branch: 'Client Project',
      partyName: 'Sunrise Public School',
      amount: 35000,
      date: daysFromNow(-18),
      paymentMode: 'Bank Transfer',
      referenceId: projClient._id,
      description: 'Client Project Milestone 1: Balaghat School Portal',
      recordedBy: admin._id,
    },
    {
      transactionId: 'BR-LECTURE-001',
      source: 'Guest Lecture',
      branch: 'Guest Lecture',
      partyName: 'Govt. Engineering College',
      amount: 20000,
      date: daysFromNow(-12),
      paymentMode: 'Bank Transfer',
      referenceId: projLecture._id,
      description: 'Guest Lecture Honorarium',
      recordedBy: admin._id,
    },
    {
      transactionId: 'BR-MEDIA-001',
      source: 'Video Media',
      branch: 'Video Media',
      partyName: 'Local EdTech Partner',
      amount: 10000,
      date: daysFromNow(-8),
      paymentMode: 'UPI',
      referenceId: projVideo._id,
      description: 'Video Media Advance',
      recordedBy: admin._id,
    },
    {
      transactionId: 'BR-LMS-001',
      source: 'Online Course Sales',
      branch: 'Online Learning',
      partyName: 'Online Subscribers',
      amount: 27000,
      date: daysFromNow(-5),
      paymentMode: 'UPI',
      referenceId: projOnline._id,
      description: 'Online Learning Course Sales',
      recordedBy: admin._id,
    },
  ]);

  await Expense.insertMany([
    { title: 'Institute Classroom Rent', category: 'Rent', branch: 'Coaching', amount: 15000, expenseDate: daysFromNow(-25), paymentMode: 'Bank Transfer', paidTo: 'Sharma Complex', addedBy: admin._id },
    { title: 'Electricity & AC Bill', category: 'Electricity Bill', branch: 'Coaching', amount: 3400, expenseDate: daysFromNow(-14), paymentMode: 'UPI', paidTo: 'MPEB', addedBy: admin._id },
    { title: 'Cloud Hosting & MongoDB Atlas', category: 'Software & Subscriptions', branch: 'Online Learning', amount: 2800, expenseDate: daysFromNow(-11), paymentMode: 'Card', paidTo: 'Cloud Services', addedBy: admin._id },
    { title: 'Workshop Travel & Logistics', category: 'Travelling', branch: 'Guest Lecture', amount: 2200, expenseDate: daysFromNow(-10), paymentMode: 'Cash', paidTo: 'Cab & Travel', addedBy: admin._id },
    { title: 'Freelance UI Asset License', category: 'Software & Subscriptions', branch: 'Client Project', amount: 4500, expenseDate: daysFromNow(-6), paymentMode: 'UPI', paidTo: 'Design Studio', addedBy: admin._id },
    { title: 'Wireless Mic & Studio Lighting', category: 'Computer & Hardware', branch: 'Video Media', amount: 6200, expenseDate: daysFromNow(-4), paymentMode: 'UPI', paidTo: 'Media Gear Store', addedBy: admin._id },
  ]);

  // 10. Student Doubts, Study Materials, Announcements & Notifications
  await DoubtQuery.insertMany([
    {
      student: stu1.user._id,
      teacher: t1._id,
      batch: mernApr._id,
      subject: 'React useEffect cleanup',
      message: 'When should we return a cleanup function inside useEffect?',
      reply: 'Whenever your effect creates timers, event listeners, or subscriptions so they tear down cleanly on unmount.',
      status: 'replied',
      repliedAt: daysFromNow(-1),
    },
    {
      student: stu2.user._id,
      teacher: t1._id,
      batch: mernApr._id,
      subject: 'JWT cookie vs Bearer header',
      message: 'Can you clarify why our login uses both HTTP-only cookie and Bearer token?',
      status: 'open',
    },
  ]);

  await StudyMaterial.insertMany([
    {
      title: 'React 19 Hooks & Component Patterns Cheat Sheet',
      description: 'Quick reference for useState, useEffect, useCallback and routing.',
      subject: reactSub._id,
      batch: mernApr._id,
      uploadedBy: t1._id,
      fileUrl: 'https://www.w3.org/WAI/WCAG21/Techniques/pdf/PDF1',
      fileType: 'pdf',
      fileName: 'react-hooks-guide.pdf',
      topic: 'React Hooks',
      chapter: 'Module 1',
      isActive: true,
    },
    {
      title: 'Python Core Reference Notes',
      description: 'Variables, loops, lists, dicts, and functions summary.',
      subject: pySub._id,
      batch: pythDec._id,
      uploadedBy: t2._id,
      fileUrl: 'https://www.w3.org/WAI/WCAG21/Techniques/pdf/PDF1',
      fileType: 'pdf',
      fileName: 'python-core-notes.pdf',
      topic: 'Python Fundamentals',
      chapter: 'Module 1',
      isActive: true,
    },
  ]);

  await Announcement.insertMany([
    {
      title: 'Welcome to the Upgraded Excellup Platform!',
      content: 'Track your batch roadmap, take timed MCQ tests, ask teachers doubts from the header, and monitor your assignments.',
      createdBy: admin._id,
      targetRole: 'all',
      priority: 'high',
      isActive: true,
    },
    {
      title: 'MERN Live Quiz Open This Week',
      content: 'MERN Stack Live Quiz (Week 2) is now active for MERN April & December 2026 batches.',
      createdBy: t1._id,
      targetRole: 'student',
      priority: 'medium',
      isActive: true,
    },
  ]);

  await Notification.insertMany([
    {
      user: stu1.user._id,
      title: 'Teacher Replied: React useEffect cleanup',
      message: 'Rahul Sharma replied to your doubt query.',
      type: 'success',
      link: '/student',
    },
    {
      user: t1._id,
      title: 'New Doubt from Sneha Patel',
      message: 'JWT cookie vs Bearer header',
      type: 'info',
      link: '/teacher/doubts',
    },
  ]);

  console.log('\nDatabase reset & seeded successfully with aligned demo data!\n');
  console.log('Login Credentials:');
  console.log('  Admin    : admin@excellup.com / Admin@123');
  console.log('  Teacher 1: teacher@excellup.com / Teacher@123 (MERN batches)');
  console.log('  Teacher 2: teacher2@excellup.com / Teacher@123 (Python batch)');
  console.log(`  Student 1: student@excellup.com / Student@123 (${stu1.seed.studentId} - MERN Apr, offline)`);
  console.log(`  Student 2: student2@excellup.com / Student@123 (${stu2.seed.studentId} - MERN Apr, hybrid)`);
  console.log(`  Student 3: student3@excellup.com / Student@123 (${stu3.seed.studentId} - MERN Dec, online)`);
  console.log(`  Student 4: student4@excellup.com / Student@123 (${stu4.seed.studentId} - Python Dec, online)`);
  console.log(`  Student 5: student5@excellup.com / Student@123 (${stu5.seed.studentId} - Python Dec, offline)`);

  await mongoose.disconnect();
  process.exit(0);
};

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
