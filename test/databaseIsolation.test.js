const {execFileSync} = require('child_process');
const path = require('path');

it('refuses the project database in test mode before opening SQLite', () => {
  const project = path.resolve(__dirname,'..');
  expect(() => execFileSync(process.execPath,['-e',"require('./src/database')"],{
    cwd:project,env:{...process.env,NODE_ENV:'test',TEST_DATABASE_PATH:path.join(project,'database.sqlite')},stdio:'pipe'
  })).toThrow(/Tests must not open the project database/);
});
