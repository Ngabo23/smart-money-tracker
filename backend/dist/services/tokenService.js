"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateAccessToken = generateAccessToken;
exports.generateRefreshToken = generateRefreshToken;
exports.verifyAccessToken = verifyAccessToken;
exports.verifyRefreshToken = verifyRefreshToken;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const ACCESS_SECRET = process.env.JWT_SECRET || 'access-secret';
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'refresh-secret';
const ACCESS_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
function generateAccessToken(userId) {
    return jsonwebtoken_1.default.sign({ userId }, ACCESS_SECRET, {
        expiresIn: ACCESS_EXPIRES_IN,
    });
}
function generateRefreshToken(userId) {
    return jsonwebtoken_1.default.sign({ userId }, REFRESH_SECRET, {
        expiresIn: REFRESH_EXPIRES_IN,
    });
}
function verifyAccessToken(token) {
    const payload = jsonwebtoken_1.default.verify(token, ACCESS_SECRET);
    return { userId: payload.userId };
}
function verifyRefreshToken(token) {
    const payload = jsonwebtoken_1.default.verify(token, REFRESH_SECRET);
    return { userId: payload.userId };
}
//# sourceMappingURL=tokenService.js.map