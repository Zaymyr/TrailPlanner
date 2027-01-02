"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { formatParisDateTime, PLATFORM_NAMES, publicSocialPostSchema, SOCIAL_PLATFORMS, type SocialPlatform } from "../../../lib/social-posts";
import { CaptionForm, toCaptionFormValues, type CaptionPayload } from "./CaptionForm";
import { adminFetch } from "./publications-api";
import { describeVideoProblem, titleFromFileName } from "./video-file";

const EMPTY_CAPTION = toCaptionFormValues("", [], null);
const openResponseSchema = z.object({ id: z.string().uuid(), uploadUrl: z.string().url() });
const postsResponseSchema = z.object({ posts: z.array(publicSocialPostSchema) });

/** Length of a local MP4, or null when the browser cannot read it (the server side still applies its limits). */
const readDuration = (file: File) =>
  new Promise<number | null>((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    const done = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () => done(Number.isFinite(video.duration) ? video.duration : null);
    video.onerror = () => done(null);
    video.src = url;
  });

/** « Nouvelle vidéo »: any MP4, its text and its time, for Instagram and the Facebook page. */
export function NewVideoCard({ accessToken, dryRunMode, onCreated }: { accessToken: string; dryRunMode: boolean; onCreated: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [fileFieldKey, setFileFieldKey] = useState(0);
  const [fileProblem, setFileProblem] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [platforms, setPlatforms] = useState<SocialPlatform[]>([...SOCIAL_PLATFORMS]);
  const [isAiGenerated, setIsAiGenerated] = useState(true);
  const [scheduledAtLocal, setScheduledAtLocal] = useState("");
  /** The file already sent: a refused text or date is corrected without sending the video again. */
  const [sent, setSent] = useState<{ file: File; id: string } | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const selectFile = async (next: File | null) => {
    setFile(next);
    setMessage(null);
    setFileProblem(next ? describeVideoProblem({ type: next.type, size: next.size, seconds: await readDuration(next) }) : null);
    if (next) setTitle((current) => current || titleFromFileName(next.name));
  };

  const create = useMutation({
    mutationFn: async (payload: CaptionPayload) => {
      if (!file) throw new Error("Choisis une vidéo.");
      let id = sent?.file === file ? sent.id : null;
      if (!id) {
        const opened = await adminFetch(accessToken, "/api/admin/social-videos", openResponseSchema, { method: "POST", body: { title: title.trim(), sizeBytes: file.size } }, "L’envoi n’a pas pu être préparé.");
        const upload = await fetch(opened.uploadUrl, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: file });
        if (!upload.ok) throw new Error(`L’envoi de la vidéo a échoué (${upload.status}).`);
        id = opened.id;
        setSent({ file, id });
      }
      return adminFetch(accessToken, `/api/admin/social-videos/${id}`, postsResponseSchema, {
        method: "POST",
        body: { caption: payload.caption, hashtags: payload.hashtags, platforms, isAiGenerated, scheduledAtLocal: scheduledAtLocal.slice(0, 16) || null },
      }, "Les publications n’ont pas pu être créées.");
    },
    onSuccess: ({ posts }) => {
      const networks = posts.map((post) => PLATFORM_NAMES[post.platform]).join(" et ");
      const at = posts[0]?.scheduledAt;
      setMessage({
        tone: "ok",
        text: at
          ? `Programmée sur ${networks} le ${formatParisDateTime(at)}${dryRunMode ? ", en simulation" : ""}. Tu peux l’annuler ci-dessous.`
          : `Brouillon créé pour ${networks}. Rien n’est publié tant que tu ne le programmes pas.`,
      });
      setFile(null);
      setFileFieldKey((key) => key + 1);
      setSent(null);
      setTitle("");
      setScheduledAtLocal("");
      onCreated();
    },
    onError: (error) => setMessage({ tone: "error", text: error instanceof Error ? error.message : "La vidéo n’a pas pu être envoyée." }),
  });

  const ready = Boolean(file && !fileProblem && title.trim() && platforms.length);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Nouvelle vidéo</CardTitle>
        <CardDescription>N’importe quelle vidéo MP4 de 3 à 90 secondes, publiée sur Instagram et sur la page Facebook.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6 text-sm lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="new-video-file">Vidéo</Label>
            {/* A new key empties the field once the posts are created. */}
            <Input key={fileFieldKey} id="new-video-file" type="file" className="pt-1.5" accept="video/mp4" disabled={create.isPending} onChange={(event) => { void selectFile(event.target.files?.[0] ?? null); }} />
            {fileProblem ? <p className="text-xs text-red-600 dark:text-red-300">{fileProblem}</p> : null}
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="new-video-title">Nom (visible seulement ici)</Label>
            <Input id="new-video-title" value={title} maxLength={200} disabled={create.isPending} onChange={(event) => setTitle(event.target.value)} />
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-medium text-foreground">Réseaux</legend>
            {SOCIAL_PLATFORMS.map((platform) => (
              <label key={platform} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-brand"
                  checked={platforms.includes(platform)}
                  disabled={create.isPending}
                  onChange={(event) => setPlatforms((current) => SOCIAL_PLATFORMS.filter((item) => (item === platform ? event.target.checked : current.includes(item))))}
                />
                {PLATFORM_NAMES[platform]}
              </label>
            ))}
          </fieldset>
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" checked={isAiGenerated} disabled={create.isPending} onChange={(event) => setIsAiGenerated(event.target.checked)} />
            <span>
              Étiquette « contenu IA »
              <span className="block text-xs text-muted-foreground">À garder si la vidéo utilise ta voix clonée ou des images générées.</span>
            </span>
          </label>
          <div className="flex flex-col gap-1">
            <Label htmlFor="new-video-schedule">Date et heure (heure de Paris)</Label>
            <Input id="new-video-schedule" type="datetime-local" className="w-auto self-start" value={scheduledAtLocal} disabled={create.isPending} onChange={(event) => setScheduledAtLocal(event.target.value)} />
            <p className="text-xs text-muted-foreground">Laisse vide pour garder un brouillon. Compte 5 à 15 minutes entre l’heure choisie et la mise en ligne.</p>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <CaptionForm
            idPrefix="new-video"
            initialValues={EMPTY_CAPTION}
            showCoverText={false}
            submitLabel={scheduledAtLocal ? "Programmer" : "Créer le brouillon"}
            isSubmitting={create.isPending}
            submitDisabled={!ready}
            onSubmit={(payload) => create.mutate(payload)}
          />
          {create.isPending ? <p className="text-muted-foreground">Envoi de la vidéo… Garde cette page ouverte.</p> : null}
          {message ? <p role="status" className={message.tone === "error" ? "text-red-600 dark:text-red-300" : "text-foreground"}>{message.text}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}
