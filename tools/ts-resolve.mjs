export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (err) {
    const relative =
      /^\.\.?\//.test(specifier) && !/\.[a-z]+$/i.test(specifier);
    if (relative && err?.code === 'ERR_MODULE_NOT_FOUND') {
      return nextResolve(`${specifier}.ts`, context);
    }
    throw err;
  }
}
