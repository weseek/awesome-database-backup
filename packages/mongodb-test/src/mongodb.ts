import { v4 as uuidv4 } from 'uuid';
import { MongoClient } from 'mongodb';
import { BSON } from 'bsonfy';
import { basename, join } from 'node:path';
import {
  writeFileSync, mkdirSync,
} from 'node:fs';
import { exec as execOriginal, execFile as execFileOriginal } from 'node:child_process';
import { promisify } from 'node:util';
import { mongodbURI } from './config/mongodb';

const exec = promisify(execOriginal);
const execFile = promisify(execFileOriginal);
const tar = require('tar');
const tmp = require('tmp');

tmp.setGracefulCleanup();

export const testMongoDBName = `dummy-${uuidv4()}`;
const client = new MongoClient(mongodbURI);

// A connection string in the form which the documents show: a database in the path, and "authSource" after "&".
// When it is cut at "&", the authentication fails because "authSource" falls back to the database in the path.
const uriWithAmpersand = new URL(mongodbURI);
const authSource = uriWithAmpersand.searchParams.get('authSource') ?? 'admin';
uriWithAmpersand.pathname = `/${testMongoDBName}`;
uriWithAmpersand.searchParams.delete('authSource');
uriWithAmpersand.searchParams.set('ssl', 'false');
uriWithAmpersand.searchParams.set('authSource', authSource);
export const mongodbURIWithAmpersand = uriWithAmpersand.toString();

export async function dropTestMongoDB(): Promise<void> {
  await client.connect();
  await client.db(testMongoDBName).dropDatabase();
  await client.close();
}

export async function prepareTestMongoDB(): Promise<void> {
  await client.connect();
  await client.db(testMongoDBName).dropDatabase();
  await client.db(testMongoDBName).createCollection('dummy');
  await client.close();
}

export async function listCollectionNamesInTestMongoDB(): Promise<Array<string>> {
  await client.connect();
  const collections = await client.db(testMongoDBName).collections();
  await client.close();
  return collections.map(collection => collection.collectionName);
}

export type TestMongoDBDocument = { _id: string, value: string };

export async function insertTestMongoDBDocument(document: TestMongoDBDocument): Promise<void> {
  await client.connect();
  await client.db(testMongoDBName).collection<TestMongoDBDocument>('dummy').insertOne({ ...document });
  await client.close();
}

export async function findTestMongoDBDocuments(): Promise<Array<TestMongoDBDocument>> {
  await client.connect();
  const documents = await client.db(testMongoDBName).collection<TestMongoDBDocument>('dummy').find().toArray();
  await client.close();
  return documents;
}

export async function restoreMongoDBArchiveBackup(archivePath: string): Promise<void> {
  // The path is passed as an argument, not through a shell
  const decompressedPath = join(tmp.dirSync({ unsafeCleanup: true }).name, 'backup.archive');
  await execFile('zstd', ['-d', archivePath, '-o', decompressedPath]);
  await execFile('mongorestore', [`--archive=${decompressedPath}`, '--uri', mongodbURI]);
}

export function createMongoDBBackup(fileName: string): string {
  const doc = {
    _id: '62406954e06d93aeef39f23c',
    test: 'test',
  };
  const docMetadata = {
    indexes: [
      {
        v: {
          $numberInt: '2',
        },
        key: {
          _id: {
            $numberInt: '1',
          },
        },
        name: '_id_',
      },
    ],
    uuid: 'c7d0dfe21d644a36bf773aad7a6f9671',
    collectionName: 'dummy',
    type: 'collection',
  };
  const tmpdir = tmp.dirSync({ unsafeCleanup: true });
  const docTopDirPath = join(tmpdir.name, testMongoDBName);
  const docDirPath = join(docTopDirPath, testMongoDBName);
  mkdirSync(docDirPath, { recursive: true });
  const docFilePath = join(docDirPath, 'dummy.bson');
  const docMetaFilePath = join(docDirPath, 'dummy.metadata.json');
  const docBackupedFilePath = join(tmpdir.name, `${fileName}.tar.zst`);

  writeFileSync(docFilePath, BSON.serialize(doc));
  writeFileSync(docMetaFilePath, JSON.stringify(docMetadata));

  // "mongodb-backup" does not use tar.
  // However, I use tar because I can't find an easy way to reproduce
  //   the compressed format of mongodump without using mongo command.
  tar.c(
    {
      sync: true,
      zstd: true,
      file: docBackupedFilePath,
      cwd: tmpdir.name,
    },
    [basename(docTopDirPath)],
  );

  return docBackupedFilePath;
}

export async function createMongoDBArchiveBackup(fileName: string): Promise<string> {
  const tmpdir = tmp.dirSync({ unsafeCleanup: true });
  const archivePath = join(tmpdir.name, `${fileName}.zst`);
  await exec(
    `set -o pipefail; mongodump --archive --uri ${mongodbURI} --db ${testMongoDBName} | zstd > ${archivePath}`,
    { shell: '/bin/bash' },
  );
  return archivePath;
}
