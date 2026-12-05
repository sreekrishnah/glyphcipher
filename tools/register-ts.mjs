// Lets `node --test` import the server's extensionless relative modules ('../core/game') by retrying with .ts.
import { register } from 'node:module';

register('./ts-resolve.mjs', import.meta.url);
