/** One line per file in a folder, to compare what two computers made: node test/checksums.ts out */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.argv[2];
for (const name of readdirSync(folder).sort())
	console.log(
		createHash('sha256')
			.update(readFileSync(join(folder, name)))
			.digest('hex'),
		name
	);
