import '@vitejs/plugin-react/preamble';

// The React refresh preamble must run before the dynamically loaded entrypoint.
await import('./main');
