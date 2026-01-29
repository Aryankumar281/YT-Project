"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";

interface Playlist {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string | null;
  videoCount: number;
  progress: {
    completed: number;
    total: number;
    percentage: number;
  };
}

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [importUrl, setImportUrl] = useState("");
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [importLoading, setImportLoading] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/auth/login");
    } else if (status === "authenticated") {
      fetchPlaylists();
    }
  }, [status, router]);

  const fetchPlaylists = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/playlists`, {
        headers: {
          'Authorization': `Bearer ${(session as any)?.backendToken || (session as any)?.accessToken || (session as any)?.user?.accessToken}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setPlaylists(data.playlists);
      } else {
        console.error("Failed to fetch playlists");
      }
    } catch (error) {
      console.error("Error fetching playlists:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleImportPlaylist = async () => {
    if (!importUrl.trim()) {
      toast({
        title: "Error",
        description: "Please enter a YouTube playlist URL",
        variant: "destructive",
      });
      return;
    }

    setImportLoading(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/playlists`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          'Authorization': `Bearer ${(session as any)?.backendToken || (session as any)?.accessToken || (session as any)?.user?.accessToken}`,
        },
        body: JSON.stringify({ url: importUrl }),
      });

      if (response.ok) {
        const data = await response.json();
        toast({
          title: "Success",
          description: `Playlist "${data.playlist.title}" imported successfully!`,
        });
        setIsImportDialogOpen(false);
        setImportUrl("");
        fetchPlaylists(); // Refresh the list
      } else {
        const errorData = await response.json();
        toast({
          title: "Error",
          description: errorData.error || "Failed to import playlist",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error importing playlist:", error);
      toast({
        title: "Error",
        description: "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setImportLoading(false);
    }
  };

  if (status === "loading" || loading) {
    return (
      <div className="container mx-auto py-10">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="border rounded-lg p-6">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-4"></div>
                <div className="h-4 bg-gray-200 rounded w-full mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-5/6 mb-4"></div>
                <div className="h-2 bg-gray-200 rounded w-full"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-10">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold">Learning Dashboard</h1>
          <p className="text-muted-foreground">Manage your YouTube learning playlists</p>
        </div>
        <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
          <DialogTrigger asChild>
            <Button>Import New Playlist</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Import YouTube Playlist</DialogTitle>
              <DialogDescription>
                Enter the URL of a YouTube playlist to import it into your learning platform.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <Input
                placeholder="https://www.youtube.com/playlist?list=..."
                value={importUrl}
                onChange={(e) => setImportUrl(e.target.value)}
              />
              <Button 
                onClick={handleImportPlaylist} 
                disabled={importLoading}
                className="w-full"
              >
                {importLoading ? "Importing..." : "Import Playlist"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {playlists.length === 0 ? (
        <div className="text-center py-12">
          <h3 className="text-lg font-medium mb-2">No playlists yet</h3>
          <p className="text-muted-foreground mb-4">Import your first YouTube playlist to get started</p>
          <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
            <DialogTrigger asChild>
              <Button>Import Playlist</Button>
            </DialogTrigger>
          </Dialog>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {playlists.map((playlist) => (
            <Card key={playlist.id} className="overflow-hidden">
              <div className="aspect-video bg-gray-200 relative">
                {playlist.thumbnailUrl ? (
                  <img 
                    src={playlist.thumbnailUrl} 
                    alt={playlist.title} 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gray-200 flex items-center justify-center">
                    <span className="text-gray-500">No thumbnail</span>
                  </div>
                )}
              </div>
              <CardHeader>
                <CardTitle className="truncate">{playlist.title}</CardTitle>
                <CardDescription className="line-clamp-2">
                  {playlist.description || "No description"}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <div className="flex items-center justify-between text-sm text-muted-foreground mb-2">
                  <span>{playlist.progress.completed}/{playlist.progress.total} videos</span>
                  <span>{playlist.progress.percentage}%</span>
                </div>
                <Progress value={playlist.progress.percentage} className="h-2" />
                <div className="mt-4 flex space-x-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="flex-1"
                    onClick={() => router.push(`/course/${playlist.id}`)}
                  >
                    View Course
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => {
                      // TODO: Implement delete playlist functionality
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}