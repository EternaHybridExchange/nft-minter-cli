import { NextResponse } from "next/server";
import { PinataSDK } from "pinata";

// Runs on the server. Keeps PINATA_JWT out of client bundles.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sdk(): PinataSDK {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) throw new Error("PINATA_JWT is not configured on the server.");
  return new PinataSDK({ pinataJwt: jwt });
}

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file" }, { status: 400 });
    }

    const pinata = sdk();
    const imageUpload = await pinata.upload.file(file);

    const name = (formData.get("name") as string | null) ?? file.name;
    const description = (formData.get("description") as string | null) ?? "";
    const attributesRaw = formData.get("attributes");
    const attributes: unknown =
      typeof attributesRaw === "string" && attributesRaw.length > 0 ? JSON.parse(attributesRaw) : [];

    const metadata = {
      name,
      description,
      image: `ipfs://${imageUpload.cid}`,
      attributes,
    };
    const metadataUpload = await pinata.upload.json(metadata).addMetadata({ name: `${name}.json` });

    return NextResponse.json({
      imageCid: imageUpload.cid,
      metadataCid: metadataUpload.cid,
      tokenUri: `ipfs://${metadataUpload.cid}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown upload error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
