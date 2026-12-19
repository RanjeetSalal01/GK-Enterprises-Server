import mongoose from 'mongoose';
import { HttpError } from "./HttpError.js";
export function parseMongoId(value, label = 'ID') {
    if (typeof value !== 'string' || !mongoose.isValidObjectId(value)) {
        throw new HttpError(400, `${label} is invalid.`);
    }
    return new mongoose.Types.ObjectId(value);
}
export function queryString(value, label) {
    if (value === undefined) {
        return undefined;
    }
    if (typeof value !== 'string') {
        throw new HttpError(400, `${label} must be a single string.`);
    }
    return value.trim() || undefined;
}
export function positiveInteger(value, label, defaultValue, maximum) {
    if (value === undefined) {
        return defaultValue;
    }
    if (typeof value !== 'string' || !/^\d+$/.test(value)) {
        throw new HttpError(400, `${label} must be a positive integer.`);
    }
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
        throw new HttpError(400, `${label} must be between 1 and ${maximum}.`);
    }
    return parsed;
}
export function optionalDate(value, label) {
    const text = queryString(value, label);
    if (!text) {
        return undefined;
    }
    const date = new Date(text);
    if (Number.isNaN(date.getTime())) {
        throw new HttpError(400, `${label} must be a valid date.`);
    }
    return date;
}
export function requestObject(value, label = 'Request body') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new HttpError(400, `${label} must be a JSON object.`);
    }
    return value;
}
