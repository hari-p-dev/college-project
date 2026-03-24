/**
 * @swagger
 * tags:
 *   name: Student
 *   description: Student management
 *
 * /api/student/register:
 *   post:
 *     summary: Student registration
 *     tags: [Student]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, phone, password, vendorId]
 *             properties:
 *               name:
 *                 type: string
 *               email:
 *                 type: string
 *               phone:
 *                 type: string
 *               password:
 *                 type: string
 *               vendorId:
 *                 type: string
 *               dateOfBirth:
 *                 type: string
 *               address:
 *                 type: string
 *     responses:
 *       201:
 *         description: Registration successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *
 * /api/student/login:
 *   post:
 *     summary: Student login
 *     tags: [Student]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     token:
 *                       type: string
 *
 * /api/student/profile:
 *   get:
 *     summary: Get student profile
 *     tags: [Student]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Student profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *   patch:
 *     summary: Update student profile
 *     tags: [Student]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [firstName, lastName, phone, studentProfile]
 *             properties:
 *               firstName:
 *                 type: string
 *               lastName:
 *                 type: string
 *               phone:
 *                 type: string
 *               studentProfile:
 *                 type: object
 *                 required: [dateOfBirth, address, city, state, zipCode, gender, emergencyPhone]
 *                 properties:
 *                   dateOfBirth:
 *                     type: string
 *                   address:
 *                     type: string
 *                   city:
 *                     type: string
 *                   state:
 *                     type: string
 *                   zipCode:
 *                     type: string
 *                   gender:
 *                     type: string
 *                   emergencyPhone:
 *                     type: string
 *                   howHeardAboutUs:
 *                     type: string
 *                   medicalConditions:
 *                     type: string
 *                   studentNotes:
 *                     type: string
 *     responses:
 *       200:
 *         description: Student profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *
 * /api/student/lessons/{lessonId}/mcq-submit:
 *   post:
 *     summary: Submit MCQ assessment answers
 *     description: >
 *       Submits answers for an MCQ lesson. Requires **STUDENT** role with a completed payment.
 *       Guest students (GUEST_STUDENT) are not permitted to access this endpoint.
 *       Students who selected "Pay Later" must complete payment before submitting.
 *     tags: [Student]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: lessonId
 *         required: true
 *         schema:
 *           type: string
 *         description: The ID of the MCQ lesson to submit answers for
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [answers]
 *             properties:
 *               answers:
 *                 type: object
 *                 description: Map of question index (0-based) to selected option index
 *                 example: { "0": 2, "1": 0, "2": 3 }
 *     responses:
 *       200:
 *         description: MCQ submitted and graded successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     score:
 *                       type: integer
 *                     total:
 *                       type: integer
 *                     passed:
 *                       type: boolean
 *                     completedLesson:
 *                       type: boolean
 *       403:
 *         description: >
 *           Access denied — either the student has not completed payment (Pay Later),
 *           or the student is not actively enrolled in the course.
 *       404:
 *         description: MCQ assessment not found for the given lesson
 */
export {};
