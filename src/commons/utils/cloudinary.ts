import { v2 as cloudinary } from 'cloudinary';

/**
 * Generates a signed Cloudinary upload credential set for direct browser uploads.
 *
 * Pattern mirrors coa-backend-api: the backend signs the request so the
 * API secret never leaves the server, while the actual file upload goes
 * directly from the browser to Cloudinary — keeping file payloads out of
 * the backend request pipeline.
 *
 * The frontend workflow:
 *  1. GET /api/dashboard/cloudinary/prepare  → receives { signature, timestamp, apiKey, cloudName, folder }
 *  2. POST directly to https://api.cloudinary.com/v1_1/<cloudName>/image/upload
 *     with the signed params + the file as FormData
 *  3. Receives { secure_url } from Cloudinary
 *  4. PATCH /api/dashboard/profile  →  { profilePicture: secure_url }
 *
 * @returns Signed credential set consumed by the frontend upload widget
 */
export async function generateCloudinaryCredentials(): Promise<{
  signature:  string;
  timestamp:  number;
  apiKey:     string;
  cloudName:  string;
  folder:     string;
}> {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key:    process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_SECRET_KEY,
  });

  const timestamp = Math.round(Date.now() / 1000);
  const folder    = 'aura-wealth';

  const paramsToSign = { timestamp, folder };
  const signature = cloudinary.utils.api_sign_request(
    paramsToSign,
    cloudinary.config().api_secret!,
  );

  return {
    signature,
    timestamp,
    apiKey:    cloudinary.config().api_key!,
    cloudName: cloudinary.config().cloud_name!,
    folder,
  };
}
