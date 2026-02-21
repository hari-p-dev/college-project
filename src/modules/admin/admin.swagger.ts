/**
 * @swagger
 * tags:
 *   name: Admin
 *   description: Admin (Vendor) management
 *
 * /api/admin/register:
 *   post:
 *     summary: Register a new vendor with admin
 *     tags: [Admin]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [vendorName, vendorEmail, vendorPhone, vendorAddress, adminName, adminEmail, password]
 *             properties:
 *               vendorName:
 *                 type: string
 *               vendorEmail:
 *                 type: string
 *               vendorPhone:
 *                 type: string
 *               vendorAddress:
 *                 type: string
 *               adminName:
 *                 type: string
 *               adminEmail:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       201:
 *         description: Vendor registered, pending approval
 *
 * /api/admin/login:
 *   post:
 *     summary: Admin login
 *     tags: [Admin]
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
 *
 * /api/admin/profile:
 *   get:
 *     summary: Get admin profile
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Admin profile
 */
export {};
