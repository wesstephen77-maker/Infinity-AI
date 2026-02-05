import { NextApiRequest, NextApiResponse } from 'next';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    // For now, let's just log the incoming body to confirm it's working
    console.log('📥 Inbound email received:', req.body);

    // Respond with a 200 OK to let Resend know we got it
    res.status(200).json({ message: 'Email received successfully' });
  } else {
    // If it's not a POST request, return a 405 Method Not Allowed
    res.setHeader('Allow', ['POST']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}

