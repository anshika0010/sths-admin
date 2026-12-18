"use client";

import dynamic from "next/dynamic";

const Editor = dynamic(
  () => import("@tinymce/tinymce-react").then((mod) => mod.Editor),
  { ssr: false }
);

export default function ProductDescriptionEditor({ value, onChange }) {
  return (
    <Editor
      value={value || ""}
      licenseKey="gpl"
      tinymceScriptSrc="/tinymce/tinymce.min.js"
      onEditorChange={(content) => onChange(content)}
      init={{
        height: 350,
        menubar: false,
        plugins: ["advlist", "autolink", "lists", "link", "charmap", "code", "fullscreen", "wordcount", "table", "image"],
        toolbar:
          "undo redo | blocks fontfamily fontsize | " +
          "bold italic underline strikethrough | forecolor backcolor | " +
          "alignleft aligncenter alignright alignjustify | " +
          "bullist numlist outdent indent | link table image | removeformat code fullscreen",

        // Copy-paste karne par source ka format (color, font, size, bold, lists, tables) jaisa ka taisa rahe
        paste_as_text: false,
        paste_remove_styles_if_webkit: false, // Chrome/Edge se paste par inline styles mat hatao
        paste_webkit_styles: "all",
        paste_merge_formats: true,
        paste_data_images: true,
        paste_convert_word_fake_lists: true, // Word ke bullets ko real list banao
        paste_tab_spaces: 4,
        convert_urls: false, // pasted links/images ke URL change na hon
        table_default_styles: { "border-collapse": "collapse", width: "100%" },
        toolbar_mode: "wrap",
        font_family_formats:
          "System Font=system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;" +
          "Arial=Arial,Helvetica,sans-serif;" +
          "Georgia=Georgia,serif;" +
          "Times New Roman=Times New Roman,Times,serif;" +
          "Verdana=Verdana,sans-serif",
        font_size_formats: "10px 12px 14px 16px 18px 20px 24px 28px 32px",
        placeholder: "Write a detailed product description...",
        branding: false,
        promotion: false,
        content_style: `
          body { font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: 1.6; padding: 8px; color: #111827; }
          p { margin: 0 0 10px; }
          ul, ol { padding-left: 25px; }
          a { color: #2563eb; text-decoration: underline; }
        `,
      }}
    />
  );
}
