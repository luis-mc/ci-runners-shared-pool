// LOOK128: the entry the parity config runs; it registers one test per pair of the table.
import { test } from '@playwright/test';
import { registerParity } from './run';

registerParity(test);
