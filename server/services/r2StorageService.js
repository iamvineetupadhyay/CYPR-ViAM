const path = require('path');
const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand } = require('@aws-sdk/client-s3');

class R2StorageService {
  constructor() {
    this.provider = process.env.B2_KEY_ID ? 'backblaze-b2' : 'cloudflare-r2';
    this.accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID || '';
    this.bucketName = process.env.B2_BUCKET_NAME || process.env.CLOUDFLARE_R2_BUCKET_NAME || '';
    this.accessKeyId = process.env.B2_KEY_ID || process.env.CLOUDFLARE_R2_ACCESS_KEY_ID || '';
    this.secretAccessKey = process.env.B2_APPLICATION_KEY || process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY || '';
    this.endpoint = process.env.B2_ENDPOINT || (this.accountId ? `https://${this.accountId}.r2.cloudflarestorage.com` : '');
    const b2Host = /^(?:https:\/\/)?s3\.([a-z0-9-]+)\.backblazeb2\.com\/?$/i.exec(this.endpoint.trim());
    if (b2Host) this.endpoint = 'https://s3.' + b2Host[1] + '.backblazeb2.com';
    this.isReady = Boolean(this.endpoint && this.accessKeyId && this.secretAccessKey && this.bucketName);
    this.missingConfig = [
      [this.provider === 'backblaze-b2' ? 'B2_ENDPOINT' : 'CLOUDFLARE_R2_ACCOUNT_ID', this.endpoint || this.accountId],
      [this.provider === 'backblaze-b2' ? 'B2_KEY_ID' : 'CLOUDFLARE_R2_ACCESS_KEY_ID', this.accessKeyId],
      [this.provider === 'backblaze-b2' ? 'B2_APPLICATION_KEY' : 'CLOUDFLARE_R2_SECRET_ACCESS_KEY', this.secretAccessKey],
      [this.provider === 'backblaze-b2' ? 'B2_BUCKET_NAME' : 'CLOUDFLARE_R2_BUCKET_NAME', this.bucketName]
    ].filter(([, value]) => !value).map(([name]) => name);
    this.client = this.isReady ? new S3Client({
      region: b2Host?.[1] || 'auto',
      requestChecksumCalculation: 'WHEN_REQUIRED',
      endpoint: this.endpoint,
      credentials: { accessKeyId: this.accessKeyId, secretAccessKey: this.secretAccessKey }
    }) : null;
  }

  isConfigured() { return this.isReady; }
  status() {
    return { configured: this.isReady, provider: this.provider, missing: this.missingConfig };
  }
  objectKey(streamId, fileName = 'video.mp4') {
    const id = String(streamId || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (!id) throw new Error('Invalid stream identifier.');
    return `streams/${id}/${path.basename(String(fileName || 'video.mp4'))}`;
  }

  async uploadStream(streamId, filePath, fileName, mimeType, fileSize) {
    if (!this.isReady) return false;
    const fs = require('fs');
    const key = this.objectKey(streamId, fileName);
    await this.client.send(new PutObjectCommand({ Bucket: this.bucketName, Key: key, Body: fs.createReadStream(filePath), ContentType: mimeType || 'application/octet-stream', ContentLength: Number(fileSize) || fs.statSync(filePath).size, Metadata: { streamid: String(streamId) } }));
    return true;
  }

  async getStream(streamId, fileName, range) {
    if (!this.isReady) return null;
    const key = this.objectKey(streamId, fileName);
    const command = range
      ? new GetObjectCommand({ Bucket: this.bucketName, Key: key, Range: range })
      : new GetObjectCommand({ Bucket: this.bucketName, Key: key });
    try { return await this.client.send(command); }
    catch (err) { if (err.name === 'NoSuchKey' || err.$metadata?.httpStatusCode === 404) return null; throw err; }
  }

  async deleteStream(streamId, fileName = 'video.mp4') {
    if (!this.isReady) return false;
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucketName, Key: this.objectKey(streamId, fileName) }));
    return true;
  }
}

module.exports = new R2StorageService();
