const mysql = require('mysql');
const dbConfig = {
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'ai_rp'
};

function query(sql, params = []) {
    return new Promise((resolve, reject) => {
        const connection = mysql.createConnection(dbConfig);
        connection.query(sql, params, (err, result) => {
            connection.end();
            if (err) reject(err);
            else resolve(result);
        });
    });
}

module.exports = query;