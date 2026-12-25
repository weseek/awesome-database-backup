import {
  describe, beforeEach, it, expect,
} from 'vitest';
import { exec as execOriginal } from 'node:child_process';
import { promisify } from 'node:util';
import {
  s3ClientConfig,
  testS3BucketURI,
  cleanTestS3Bucket,
  listFileNamesInTestS3Bucket,
  storageConfig,
  testGCSBucketURI,
  initFakeGCSServer,
  cleanTestGCSBucket,
  listFileNamesInTestGCSBucket,
  downloadFileFromTestGCSBucket,
} from '@awesome-database-backup/storage-service-test';
import {
  prepareTestMongoDB,
  dropTestMongoDB,
  insertTestMongoDBDocument,
  findTestMongoDBDocuments,
  restoreMongoDBArchiveBackup,
  mongodbURI,
  mongodbURIWithAmpersand,
} from '@awesome-database-backup/mongodb-test';

const exec = promisify(execOriginal);

const execBackupCommand = 'pnpm exec ts-node src/backup';

describe('backup', () => {
  describe('when option --help is specified', () => {
    const commandLine = `${execBackupCommand} --help`;
    it('show help messages', async() => {
      expect(await exec(commandLine)).toEqual({
        stdout: expect.stringContaining('Usage:'),
        stderr: '',
      });
    });
  });

  describe('when no option is specified', () => {
    const commandLine = `${execBackupCommand}`;
    it('throw error message', async() => {
      await expect(exec(commandLine)).rejects.toThrowError(
        /required option '--target-bucket-url <TARGET_BUCKET_URL> \*\*MANDATORY\*\*' not specified/,
      );
    });
  });

  describe('when valid S3 options are specified', () => {
    beforeEach(cleanTestS3Bucket);
    beforeEach(prepareTestMongoDB);

    describe('and when backup tool options are specified', () => {
      const commandLine = `${execBackupCommand} \
        --aws-endpoint-url ${s3ClientConfig.endpoint} \
        --aws-region ${s3ClientConfig.region} \
        --aws-access-key-id ${s3ClientConfig.credentials.accessKeyId} \
        --aws-secret-access-key ${s3ClientConfig.credentials.secretAccessKey} \
        --backup-tool-options "--uri ${mongodbURI}" \
        --target-bucket-url ${testS3BucketURI} \
        --save-with-tempfile`;

      it('backup mongo in bucket', async() => {
        expect(await exec(commandLine)).toEqual({
          stdout: expect.stringMatching(/=== backup started at .* ===/),
          stderr: '',
        });
      });
    });
  });

  describe('when valid S3 options with stream mode are specified', () => {
    beforeEach(cleanTestS3Bucket);
    beforeEach(prepareTestMongoDB);

    describe('and when backup tool options are specified', () => {
      const commandLine = `${execBackupCommand} \
        --aws-endpoint-url ${s3ClientConfig.endpoint} \
        --aws-region ${s3ClientConfig.region} \
        --aws-access-key-id ${s3ClientConfig.credentials.accessKeyId} \
        --aws-secret-access-key ${s3ClientConfig.credentials.secretAccessKey} \
        --backup-tool-options "--uri ${mongodbURI}" \
        --target-bucket-url ${testS3BucketURI}`;

      it('backup mongo in bucket using stream mode', async() => {
        expect((await listFileNamesInTestS3Bucket()).length).toBe(0);
        expect(await exec(commandLine)).toEqual({
          stdout: expect.stringMatching(/=== backup started at .* \(stream mode\) ===/),
          stderr: '',
        });
        expect((await listFileNamesInTestS3Bucket()).length).toBe(1);
      });
    });
  });

  describe('when the connection string contains "&" and is quoted', () => {
    const document = { _id: 'quoting', value: 'backed up' };

    beforeEach(initFakeGCSServer);
    beforeEach(cleanTestGCSBucket);
    beforeEach(prepareTestMongoDB);
    beforeEach(async() => {
      await insertTestMongoDBDocument(document);
    });

    it.each([
      ['stream mode', ''],
      ['tempfile mode', '--save-with-tempfile'],
    ])('backup the documents in %s', async(_mode, modeOption) => {
      // The option string is interpreted by a shell, so the argument with "&" is quoted as the documents show
      const commandLine = `${execBackupCommand} \
        --gcp-endpoint-url ${storageConfig.apiEndpoint} \
        --gcp-project-id ${storageConfig.projectId} \
        --gcp-client-email ${storageConfig.credentials.client_email} \
        --gcp-private-key ${storageConfig.credentials.private_key} \
        --backup-tool-options "--uri '${mongodbURIWithAmpersand}'" \
        --target-bucket-url ${testGCSBucketURI}/ ${modeOption}`;

      await exec(commandLine);

      const fileNames = await listFileNamesInTestGCSBucket();
      expect(fileNames.length).toBe(1);
      await dropTestMongoDB();
      await restoreMongoDBArchiveBackup(await downloadFileFromTestGCSBucket(fileNames[0]));
      expect(await findTestMongoDBDocuments()).toEqual([document]);
    });
  });

  describe('when valid GCS options are specified', () => {
    beforeEach(initFakeGCSServer);
    beforeEach(cleanTestGCSBucket);
    beforeEach(prepareTestMongoDB);

    describe('and when backup tool options are specified', () => {
      const commandLine = `${execBackupCommand} \
        --gcp-endpoint-url ${storageConfig.apiEndpoint} \
        --gcp-project-id ${storageConfig.projectId} \
        --gcp-client-email ${storageConfig.credentials.client_email} \
        --gcp-private-key ${storageConfig.credentials.private_key} \
        --backup-tool-options "--uri ${mongodbURI}" \
        --target-bucket-url ${testGCSBucketURI}/ \
        --save-with-tempfile`;

      it('backup mongo in bucket', async() => {
        expect((await listFileNamesInTestGCSBucket()).length).toBe(0);
        expect(await exec(commandLine)).toEqual({
          stdout: expect.stringMatching(/=== backup started at .* ===/),
          stderr: '',
        });
        expect((await listFileNamesInTestGCSBucket()).length).toBe(1);
      });
    });
  });

  describe('when valid GCS options with stream mode are specified', () => {
    beforeEach(initFakeGCSServer);
    beforeEach(cleanTestGCSBucket);
    beforeEach(prepareTestMongoDB);

    describe('and when backup tool options are specified', () => {
      const commandLine = `${execBackupCommand} \
        --gcp-endpoint-url ${storageConfig.apiEndpoint} \
        --gcp-project-id ${storageConfig.projectId} \
        --gcp-client-email ${storageConfig.credentials.client_email} \
        --gcp-private-key ${storageConfig.credentials.private_key} \
        --backup-tool-options "--uri ${mongodbURI}" \
        --target-bucket-url ${testGCSBucketURI}/`;

      it('backup mongo in bucket using stream mode', async() => {
        expect((await listFileNamesInTestGCSBucket()).length).toBe(0);
        expect(await exec(commandLine)).toEqual({
          stdout: expect.stringMatching(/=== backup started at .* \(stream mode\) ===/),
          stderr: '',
        });
        expect((await listFileNamesInTestGCSBucket()).length).toBe(1);
      });
    });
  });
});
