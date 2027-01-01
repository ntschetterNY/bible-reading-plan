export async function resolve(specifier, context, next) {
  if (specifier.startsWith(".") && !/\.(?:[cm]?js|ts|json|node)$/.test(specifier)) {
    return next(`${specifier}.ts`, context);
  }
  return next(specifier, context);
}
