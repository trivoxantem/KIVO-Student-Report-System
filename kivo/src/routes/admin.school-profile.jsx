import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, ImagePlus, Upload } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/api/client";
import PageHead from "@/components/PageHead";
import { ApiErrorMessage, ApiLoading } from "@/components/ApiFeedback";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/school-profile")({
  head: () => ({ meta: [{ title: "School profile — KIVO" }] }),
  component: SchoolProfilePage,
});

function SchoolProfilePage() {
  const queryClient = useQueryClient();
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const schoolsQ = useQuery({
    queryKey: ["School", "all"],
    queryFn: api.schools,
  });
  const school = schoolsQ.data?.[0];

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const upload = useMutation({
    mutationFn: ({ schoolId, formData }) => api.updateSchoolLogo(schoolId, formData),
    onSuccess: async (updatedSchool) => {
      queryClient.setQueryData(["School", "all"], (schools = []) =>
        schools.map((item) => item.id === updatedSchool.id ? updatedSchool : item)
      );
      setSelectedFile(null);
      await queryClient.invalidateQueries({ queryKey: ["School"] });
      await queryClient.invalidateQueries({ queryKey: ["ReportCard"] });
      toast.success("School logo updated");
    },
    onError: (error) => toast.error(error.message || "Could not upload the school logo."),
  });

  const submit = (event) => {
    event.preventDefault();
    if (!school || !selectedFile) return;
    const formData = new FormData();
    formData.append("logo", selectedFile);
    upload.mutate({ schoolId: school.id, formData });
  };

  const logoUrl = previewUrl || school?.logo;

  return (
    <div className="space-y-6">
      <PageHead
        title="School profile"
        desc="Upload your school's logo. The saved logo appears on student report cards and PDF downloads."
      />

      {schoolsQ.isLoading && <ApiLoading label="Loading school profile…" />}
      <ApiErrorMessage error={schoolsQ.error} />

      {school && (
        <section className="max-w-3xl rounded-2xl border border-white/[0.07] bg-card/70 p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
              <Building2 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-heading text-lg font-semibold">{school.name}</h2>
              <p className="text-sm text-muted-foreground">School logo</p>
            </div>
          </div>

          <div className="mt-6 flex min-h-48 items-center justify-center rounded-2xl border border-dashed border-white/10 bg-black/20 p-6">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={`${school.name} logo preview`}
                className="max-h-40 max-w-full object-contain"
              />
            ) : (
              <div className="text-center text-muted-foreground">
                <ImagePlus className="mx-auto h-8 w-8 opacity-60" />
                <p className="mt-2 text-sm">No school logo uploaded</p>
              </div>
            )}
          </div>

          <form onSubmit={submit} className="mt-5 space-y-4">
            <label className="block space-y-2">
              <span className="text-sm font-medium">Choose a logo image</span>
              <input
                type="file"
                accept="image/*"
                onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
                className="block w-full cursor-pointer rounded-xl border border-white/10 bg-black/20 text-sm text-muted-foreground file:mr-4 file:border-0 file:bg-primary/10 file:px-4 file:py-3 file:font-medium file:text-primary hover:file:bg-primary/15"
              />
            </label>
            <ApiErrorMessage error={upload.error} />
            <Button
              type="submit"
              disabled={!selectedFile || upload.isPending}
              className="rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <Upload className="mr-2 h-4 w-4" />
              {upload.isPending ? "Uploading logo…" : "Upload school logo"}
            </Button>
          </form>
        </section>
      )}
    </div>
  );
}
