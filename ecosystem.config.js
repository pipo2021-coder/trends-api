module.exports = {
    apps: [{
        name: 'api-gateway',
        script: 'dist/main.js',
        instances: '1', // Usa todos los núcleos disponibles
        exec_mode: 'fork',
        watch: false,
        max_memory_restart: '1G',
        env: {
            NODE_ENV: 'production',
        },
        env_production: {
            NODE_ENV: 'production',
        }
    }]
};