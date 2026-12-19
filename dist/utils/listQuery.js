const escapeRegex = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const positiveInt = (v, fallback) => {
    const n = Number(v);
    return Number.isInteger(n) && n > 0 ? n : fallback;
};
export function listQuery(req, fields) {
    const page = positiveInt(req.query.page, 1);
    const limit = Math.min(positiveInt(req.query.pageSize, 25), 100);
    const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
    const filter = search
        ? { $or: fields.map((f) => ({ [f]: { $regex: escapeRegex(search), $options: "i" } })) }
        : {};
    return { filter, limit, skip: (page - 1) * limit };
}
