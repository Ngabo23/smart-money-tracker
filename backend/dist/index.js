"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
require("express-async-errors");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const node_cron_1 = __importDefault(require("node-cron"));
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const auth_1 = __importDefault(require("./routes/auth"));
const accounts_1 = __importDefault(require("./routes/accounts"));
const transactions_1 = __importDefault(require("./routes/transactions"));
const categories_1 = __importDefault(require("./routes/categories"));
const budgets_1 = __importDefault(require("./routes/budgets"));
const reports_1 = __importDefault(require("./routes/reports"));
const imports_1 = __importDefault(require("./routes/imports"));
const connections_1 = __importDefault(require("./routes/connections"));
const syncService_1 = require("./services/syncService");
const app = (0, express_1.default)();
// Middleware
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
}));
app.use(express_1.default.json());
app.use(express_1.default.urlencoded({ extended: true }));
// Routes
app.use('/api/auth', auth_1.default);
app.use('/api/accounts', accounts_1.default);
app.use('/api/transactions', transactions_1.default);
app.use('/api/categories', categories_1.default);
app.use('/api/budgets', budgets_1.default);
app.use('/api/reports', reports_1.default);
app.use('/api/imports', imports_1.default);
app.use('/api/connections', connections_1.default);
// Health check
app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
// Global error handler
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err, _req, res, _next) => {
    if (err instanceof zod_1.ZodError) {
        res.status(400).json({
            error: 'Validation failed',
            details: err.errors.map((e) => ({
                field: e.path.join('.'),
                message: e.message,
            })),
        });
        return;
    }
    if (err instanceof client_1.Prisma.PrismaClientKnownRequestError) {
        if (err.code === 'P2002') {
            res.status(409).json({ error: 'Resource already exists (unique constraint violation)' });
            return;
        }
        if (err.code === 'P2025') {
            res.status(404).json({ error: 'Resource not found' });
            return;
        }
        res.status(400).json({ error: `Database error: ${err.code}` });
        return;
    }
    if (err instanceof client_1.Prisma.PrismaClientValidationError) {
        res.status(400).json({ error: 'Invalid data provided to the database' });
        return;
    }
    if (err instanceof Error) {
        const status = err.status ?? 500;
        res.status(status).json({ error: err.message || 'Internal server error' });
        return;
    }
    res.status(500).json({ error: 'Internal server error' });
});
const PORT = parseInt(process.env.PORT || '3001', 10);
if (process.env.NODE_ENV !== 'test') {
    // Check authorized API bank connections every hour
    node_cron_1.default.schedule('0 * * * *', () => {
        (0, syncService_1.runScheduledSyncs)().catch((err) => {
            console.error('Auto-sync cron error:', err);
        });
    });
    app.listen(PORT, () => {
        console.log(`Smart Money Tracker backend running on port ${PORT}`);
    });
}
exports.default = app;
//# sourceMappingURL=index.js.map