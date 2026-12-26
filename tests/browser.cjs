// The published SDK's UMD wrapper uses the browser global even in CommonJS.
globalThis.self = globalThis;
