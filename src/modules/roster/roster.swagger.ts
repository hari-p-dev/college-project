/**
 * @swagger
 * components:
 *   schemas:
 *     RosterSection:
 *       type: object
 *       properties:
 *         sectionName:
 *           type: string
 *         instructorId:
 *           type: string
 *           nullable: true
 *     Roster:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *         name:
 *           type: string
 *         courseId:
 *           type: string
 *         days:
 *           type: array
 *           items:
 *             type: string
 *         startTime:
 *           type: string
 *         endTime:
 *           type: string
 *         status:
 *           type: string
 *           enum: [ACTIVE, COMPLETED]
 *         sections:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/RosterSection'
 */

/**
 * @swagger
 * /api/roster:
 *   post:
 *     summary: Create a new roster (Vendor only)
 *     tags: [Roster]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Roster'
 *     responses:
 *       201:
 *         description: Roster created
 *   get:
 *     summary: Get all rosters for the vendor
 *     tags: [Roster]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of rosters
 *
 * /api/student/roster:
 *   get:
 *     summary: Get completed rosters for the student
 *     tags: [Student]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of completed rosters
 */
export const rosterSwagger = {};
