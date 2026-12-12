"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { SelectField } from "@/shared/ui/select-field";
import { MEDIA_FOLDERS, type MediaFolder } from "../../application/media";
import { UploadZone } from "./upload-zone";

// Multiple upload of the library screen: the folder is chosen once, alternative texts are filled in afterwards.
export function LibraryUpload({ defaultFolder }: { defaultFolder: MediaFolder }) {
  const text = getMessages().admin.media;
  const router = useRouter();
  const [folder, setFolder] = useState<MediaFolder>(defaultFolder);

  return (
    <section aria-label={text.upload} className="flex flex-col gap-3">
      <SelectField
        label={text.uploadFolder}
        value={folder}
        onChange={(event) => setFolder(event.currentTarget.value as MediaFolder)}
        options={MEDIA_FOLDERS.map((value) => ({ value, label: text.folders[value] }))}
        hint={text.uploadHint}
        className="max-w-sm"
      />
      <UploadZone folder={folder} onSettled={(count) => count > 0 && router.refresh()} />
    </section>
  );
}
