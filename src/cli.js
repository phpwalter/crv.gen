#!/usr/bin/env node
// crv.gen command line.
//   build   full site build
//   home    rebuild index.html (daily featured shows and genres)
//   queue   process the database rebuild queue
//   images  regenerate published images from assets-master
//   config  print the resolved configuration (password hidden)
//   new-show <genre> "Name" …  create assets-master/shows/<genre>/<slug> folders

const command = process.argv[2] ?? 'help';

const commands = {
  async config() {
    const { config } = await import('./config.js');
    const safe = { ...config, db: { ...config.db, password: config.db.password ? '********' : '' } };
    console.log(JSON.stringify(safe, null, 2));
  },
  // npm run new-show -- <genre> "Show Name" ["Another Show" …]
  async 'new-show'() {
    const [genre, ...names] = process.argv.slice(3);
    if (!genre || !names.length) throw new Error('Usage: npm run new-show -- <genre> "Show Name" ["Another Show" …]');
    const [{ config }, { slugify }, fs, path] = await Promise.all([
      import('./config.js'), import('./lib/slug.js'), import('node:fs/promises'), import('node:path'),
    ]);
    for (const name of names) {
      const dir = path.join(config.paths.assetsMaster, 'shows', slugify(genre), slugify(name));
      await fs.mkdir(dir, { recursive: true });
      console.log(`${name} -> ${dir}`);
    }
  },
  async build() { notYet('build'); },
  async home() { notYet('home'); },
  async queue() { notYet('queue'); },
  async images() { notYet('images'); },
  async help() {
    console.log('Usage: crv-gen <build|home|queue|images|config|new-show>');
  },
};

function notYet(name) {
  console.error(`"${name}" is not implemented yet.`);
  process.exitCode = 1;
}

const run = commands[command] ?? commands.help;
run().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
