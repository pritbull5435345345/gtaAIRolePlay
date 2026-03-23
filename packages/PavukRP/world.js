// packages/PavukRP/world.js

setInterval(() => {
    const now = new Date();
    // Московское время (UTC+3)
    const mskHour = (now.getUTCHours() + 3) % 24;
    mp.world.time.hour = mskHour;
    mp.world.time.minute = now.getUTCMinutes();
}, 1000);