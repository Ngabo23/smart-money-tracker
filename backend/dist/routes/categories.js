"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const enums_1 = require("../types/enums");
const auth_1 = require("../middleware/auth");
const validate_1 = require("../middleware/validate");
const router = (0, express_1.Router)();
const prisma = new client_1.PrismaClient();
router.use(auth_1.authMiddleware);
const createCategorySchema = zod_1.z.object({
    name: zod_1.z.string().min(1, 'Category name is required'),
    color: zod_1.z.string().default('#6366f1'),
    icon: zod_1.z.string().optional(),
    type: zod_1.z.nativeEnum(enums_1.CategoryType),
});
const updateCategorySchema = zod_1.z.object({
    name: zod_1.z.string().min(1).optional(),
    color: zod_1.z.string().optional(),
    icon: zod_1.z.string().optional(),
    type: zod_1.z.nativeEnum(enums_1.CategoryType).optional(),
});
// GET /api/categories
router.get('/', async (req, res) => {
    const categories = await prisma.category.findMany({
        where: { userId: req.userId },
        orderBy: [{ type: 'asc' }, { name: 'asc' }],
        include: {
            _count: { select: { transactions: true } },
        },
    });
    res.json({ categories });
});
// POST /api/categories
router.post('/', (0, validate_1.validate)(createCategorySchema), async (req, res) => {
    const data = req.body;
    const category = await prisma.category.create({
        data: { ...data, userId: req.userId },
    });
    res.status(201).json({ category });
});
// GET /api/categories/:id
router.get('/:id', async (req, res) => {
    const category = await prisma.category.findFirst({
        where: { id: req.params.id, userId: req.userId },
        include: {
            _count: { select: { transactions: true } },
        },
    });
    if (!category) {
        res.status(404).json({ error: 'Category not found' });
        return;
    }
    res.json({ category });
});
// PUT /api/categories/:id
router.put('/:id', (0, validate_1.validate)(updateCategorySchema), async (req, res) => {
    const existing = await prisma.category.findFirst({
        where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
        res.status(404).json({ error: 'Category not found' });
        return;
    }
    const data = req.body;
    const category = await prisma.category.update({ where: { id: req.params.id }, data });
    res.json({ category });
});
// DELETE /api/categories/:id
router.delete('/:id', async (req, res) => {
    const existing = await prisma.category.findFirst({
        where: { id: req.params.id, userId: req.userId },
    });
    if (!existing) {
        res.status(404).json({ error: 'Category not found' });
        return;
    }
    await prisma.category.delete({ where: { id: req.params.id } });
    res.json({ message: 'Category deleted successfully' });
});
exports.default = router;
//# sourceMappingURL=categories.js.map