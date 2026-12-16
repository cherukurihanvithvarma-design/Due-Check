/** Copy only the allowed fields, so clients cannot set things like _id or createdAt. */
export function pick(source, fields) {
  const result = {};
  for (const field of fields) {
    if (source?.[field] !== undefined) result[field] = source[field];
  }
  return result;
}
