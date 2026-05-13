import jwt from "jsonwebtoken";
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
throw new Error("JWT_SECRET is required");
}


export const signJwt = (payload, options = {}) => {
return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d", ...options });
};


export const verifyJwt = (token) => {
return jwt.verify(token, JWT_SECRET);
};
