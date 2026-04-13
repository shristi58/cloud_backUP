import { provisionUserStorage } from '../../server/storageService.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ message: 'Method not allowed.' });
    return;
  }

  try {
    const result = await provisionUserStorage(req.body?.user);
    res.status(200).json(result);
  } catch (error) {
    res.status(500).json({ message: error.message || 'Provisioning failed.' });
  }
}
