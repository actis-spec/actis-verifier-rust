import { UploadDropzone } from "@/components/UploadDropzone";

export default function UploadPage() {
  return (
    <div style={{ maxWidth: 600, margin: "0 auto", padding: "2rem" }}>
      <h1>Upload bundle</h1>
      <p>Drag and drop a .zip ACTIS bundle or click to select. Sent to Pact Cloud as multipart/form-data (bundle + disclosure_level: internal).</p>
      <UploadDropzone />
    </div>
  );
}
