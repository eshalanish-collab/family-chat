const bcrypt = require('bcrypt');

// Change these 3 passwords to whatever you and your parents want
const passwords = {
  Eshal: "0805",
Shabna: "0310",
  Anish: "3010"
};

async function hashAll() {
  for (const [name, password] of Object.entries(passwords)) {
    const hash = await bcrypt.hash(password, 10);
    console.log(`${name}: ${hash}`);
  }
}

hashAll();