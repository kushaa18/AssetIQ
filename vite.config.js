import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
// https://vitejs.dev/config/
function httpsConfig() {
    // Prefer env-provided certs
    var keyPath = process.env.VITE_DEV_HTTPS_KEY;
    var certPath = process.env.VITE_DEV_HTTPS_CERT;
    if (keyPath && certPath && fs.existsSync(keyPath) && fs.existsSync(certPath)) {
        return {
            key: fs.readFileSync(keyPath),
            cert: fs.readFileSync(certPath),
        };
    }
    // Fallback: look in ./certs
    var certsDir = path.resolve(__dirname, 'certs');
    var keyFile = ['key.pem', 'server.key'].map(function (f) { return path.join(certsDir, f); }).find(fs.existsSync);
    var certFile = ['cert.pem', 'server.crt'].map(function (f) { return path.join(certsDir, f); }).find(fs.existsSync);
    if (keyFile && certFile) {
        return {
            key: fs.readFileSync(keyFile),
            cert: fs.readFileSync(certFile),
        };
    }
    return undefined;
}
export default defineConfig(function () {
    var https = httpsConfig();
    return {
        plugins: [react()],
        resolve: {
            alias: {
                '@': '/src',
            },
        },
        server: {
            host: true, // allow LAN access
            port: 5173,
            strictPort: true,
            https: https,
        },
        preview: {
            host: true,
            port: 5173,
            https: https,
        },
    };
});
