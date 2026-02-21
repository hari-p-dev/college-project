/**
 * @swagger
 * tags:
 *   name: SuperAdmin
 *   description: Super Admin management
 *
 * /api/super-admin/login:
 *   post:
 *     summary: Super Admin login
 *     tags: [SuperAdmin]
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
 *       401:
 *         description: Invalid credentials
 *
 * /api/super-admin/vendors:
 *   get:
 *     summary: Get all vendors
 *     tags: [SuperAdmin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, ACTIVE, INACTIVE, SUSPENDED]
 *     responses:
 *       200:
 *         description: List of vendors
 *
 * /api/super-admin/stats:
 *   get:
 *     summary: Get platform stats
 *     tags: [SuperAdmin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Platform statistics
 *
 * /api/super-admin/vendors/{id}/approve:
 *   post:
 *     summary: Approve a vendor
 *     tags: [SuperAdmin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [subscriptionFee]
 *             properties:
 *               subscriptionFee:
 *                 type: number
 *     responses:
 *       200:
 *         description: Vendor approved
 *
 * /api/super-admin/vendors/{id}/reject:
 *   post:
 *     summary: Reject a vendor
 *     tags: [SuperAdmin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               rejectionRemarks:
 *                 type: string
 *     responses:
 *       200:
 *         description: Vendor rejected
 */
export {};
