"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { CoursePageProps } from "../../../types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Play, Pause, RotateCcw, Clock, MessageSquare, BookOpen, BarChart3, Bot, Send } from "lucide-react";
import YouTube from "react-youtube";

interface Video {
  id: string;
  youtubeVideoId: string;
  title: string;
  description: string;
  position: number;
  duration: number; // in seconds
  thumbnailUrl: string | null;
  progress: {
    completed: boolean;
    lastPosition: number;
  } | null;
}

interface Playlist {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string | null;
  videos: Video[];
}

export default function CourseView({ params }: CoursePageProps) {
  const { data: session } = useSession();
  const { playlistId } = params;
  const router = useRouter();
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [playerState, setPlayerState] = useState({
    isPlaying: false,
    currentTime: 0,
    duration: 0,
  });
  const [notes, setNotes] = useState<{timestampSeconds: number, noteText: string}[]>([]);
  const [newNote, setNewNote] = useState("");
  const [currentTime, setCurrentTime] = useState(0);
  const [loading, setLoading] = useState(true);
  const [player, setPlayer] = useState<any>(null);
  
  // AI Query state
  const [aiQuery, setAiQuery] = useState("");
  const [aiResponses, setAiResponses] = useState<{query: string, response: string}[]>([]);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    const checkAuthAndFetch = async () => {
      if (!session) {
        router.push("/auth/login");
        return;
      }
      
      fetchPlaylist();
    };
    
    checkAuthAndFetch();
  }, [params.playlistId, session, router]);

  const fetchPlaylist = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/playlists/${playlistId}`, {
        headers: {
          'Authorization': `Bearer ${(session as any)?.backendToken || (session as any)?.accessToken || (session as any)?.user?.accessToken}`,
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        setPlaylist(data.playlist);
        
        // Set active video to the first uncompleted video, or first video if all completed
        const firstUncompleted = data.playlist.videos && data.playlist.videos.length > 0 
          ? data.playlist.videos.findIndex((v: Video) => !v.progress?.completed)
          : -1;
        setActiveVideoIndex(firstUncompleted >= 0 ? firstUncompleted : 0);
      } else {
        console.error(`Failed to fetch playlist: ${response.status} ${response.statusText}`);
        // Explicitly set playlist to null to trigger the "not found" UI
        setPlaylist(null);
        
        // Show specific error messages based on status code
        if (response.status === 404) {
          console.error("Playlist not found or does not belong to user");
        } else if (response.status === 401) {
          console.error("Unauthorized - please log in again");
        } else if (response.status === 403) {
          console.error("Access denied - playlist doesn't belong to you");
        }
      }
    } catch (error) {
      console.error("Error fetching playlist:", error);
    } finally {
      setLoading(false);
    }
  };

  const handlePlayerReady = (event: any) => {
    setPlayer(event.target);
    setPlayerState(prev => ({
      ...prev,
      duration: event.target.getDuration()
    }));
  };

  const handlePlayerStateChange = (event: any) => {
    const state = event.data;
    if (state === 1) { // Playing
      setPlayerState(prev => ({ ...prev, isPlaying: true }));
    } else if (state === 2) { // Paused
      setPlayerState(prev => ({ ...prev, isPlaying: false }));
    } else if (state === 0) { // Ended
      setPlayerState(prev => ({ ...prev, isPlaying: false }));
      handleMarkComplete();
      // Move to next video if available
      if (activeVideoIndex < (playlist?.videos.length ?? 0) - 1) {
        setActiveVideoIndex(prev => prev + 1);
      }
    }
  };

  const handlePlayerTimeUpdate = () => {
    if (player) {
      const time = player.getCurrentTime();
      setCurrentTime(time);
      setPlayerState(prev => ({ ...prev, currentTime: time }));
    }
  };

  const handlePlayPause = () => {
    if (player) {
      if (playerState.isPlaying) {
        player.pauseVideo();
      } else {
        player.playVideo();
      }
    }
  };

  const handleSeekTo = (seconds: number) => {
    if (player) {
      player.seekTo(seconds, true);
      setCurrentTime(seconds);
    }
  };

  const handleMarkComplete = async () => {
    if (!playlist || !playlist.videos || activeVideoIndex < 0 || activeVideoIndex >= playlist.videos.length) return;
    
    const currentVideo = playlist.videos[activeVideoIndex];
    const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/progress/${currentVideo.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        'Authorization': `Bearer ${(session as any)?.backendToken || (session as any)?.accessToken || (session as any)?.user?.accessToken}`,
      },
      body: JSON.stringify({
        completed: true,
        lastPosition: currentTime,
      }),
    });
    
    if (response.ok) {
      // Update local state
      const updatedPlaylist = { ...playlist };
      updatedPlaylist.videos[activeVideoIndex].progress = {
        completed: true,
        lastPosition: currentTime,
      };
      setPlaylist(updatedPlaylist);
    }
  };

  const handleAddNote = async () => {
    if (!newNote.trim() || !playlist || !playlist.videos || activeVideoIndex < 0 || activeVideoIndex >= playlist.videos.length) return;
    
    const currentVideo = playlist.videos[activeVideoIndex];
    
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/notes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          'Authorization': `Bearer ${(session as any)?.backendToken || (session as any)?.accessToken || (session as any)?.user?.accessToken}`,
        },
        body: JSON.stringify({
          videoId: currentVideo.id,
          timestampSeconds: Math.floor(currentTime),
          noteText: newNote.trim(),
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setNotes([...notes, data.note]);
        setNewNote("");
      }
    } catch (error) {
      console.error("Error adding note:", error);
    }
  };

  const handleSeekToNote = (timestamp: number) => {
    handleSeekTo(timestamp);
  };

  const handleAskAI = async () => {
    if (!aiQuery.trim() || !playlist || !playlist.videos || activeVideoIndex < 0 || activeVideoIndex >= playlist.videos.length) return;
    
    const currentVideo = playlist.videos[activeVideoIndex];
    
    setAiLoading(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/ask-ai`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          'Authorization': `Bearer ${(session as any)?.backendToken || (session as any)?.accessToken || (session as any)?.user?.accessToken}`,
        },
        body: JSON.stringify({
          videoId: currentVideo.id,
          queryText: aiQuery,
          timestampSeconds: Math.floor(currentTime),
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        setAiResponses([{ query: aiQuery, response: data.query.aiResponse }, ...aiResponses]);
        setAiQuery("");
      } else {
        const errorData = await response.json();
        setAiResponses([{ query: aiQuery, response: `Error: ${errorData.error || 'Failed to get AI response'}` }, ...aiResponses]);
      }
    } catch (error) {
      console.error("Error asking AI:", error);
      setAiResponses([{ query: aiQuery, response: "Error: Failed to get AI response" }, ...aiResponses]);
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto py-10">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="aspect-video bg-gray-200 rounded"></div>
              <div className="h-4 bg-gray-200 rounded w-1/2"></div>
            </div>
            <div className="space-y-4">
              <div className="h-10 bg-gray-200 rounded"></div>
              <div className="h-20 bg-gray-200 rounded"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!playlist) {
    return (
      <div className="container mx-auto py-10 text-center">
        <div className="max-w-md mx-auto">
          <div className="text-6xl mb-4">😢</div>
          <h2 className="text-2xl font-bold mb-2">Playlist Not Found</h2>
          <p className="text-muted-foreground mb-6">
            The playlist you're looking for doesn't exist or you don't have permission to access it.
          </p>
          <div className="space-y-3">
            <Button onClick={() => router.push('/')} className="w-full">
              Go to Dashboard
            </Button>
            <Button variant="outline" onClick={() => router.back()} className="w-full">
              Go Back
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const activeVideo = playlist?.videos?.[activeVideoIndex] || null;
  const progressPercentage = activeVideo?.progress 
    ? Math.round((activeVideo.progress.lastPosition / activeVideo.duration) * 100) 
    : 0;

  return (
    <div className="container mx-auto py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">{playlist.title}</h1>
        <p className="text-muted-foreground">{playlist.description}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Video Player Section */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardContent className="p-4">
              {activeVideo ? (
                <YouTube
                  videoId={activeVideo.youtubeVideoId}
                  opts={{
                    height: "400",
                    width: "100%",
                    playerVars: {
                      autoplay: 0,
                      controls: 1,
                      rel: 0,
                      modestbranding: 1,
                    },
                  }}
                  onReady={handlePlayerReady}
                  onStateChange={handlePlayerStateChange}
                  onPlaybackQualityChange={(event: any) => console.log('Playback quality changed:', event)}
                  onPlaybackRateChange={(event: any) => console.log('Playback rate changed:', event)}
                />
              ) : (
                <div className="aspect-video bg-gray-200 rounded flex items-center justify-center">
                  <p>No video selected</p>
                </div>
              )}
              
              <div className="mt-4 flex items-center space-x-2">
                <Button size="sm" onClick={handlePlayPause}>
                  {playerState.isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleSeekTo(0)}>
                  <RotateCcw className="h-4 w-4" />
                </Button>
                
                <div className="ml-4 flex-1">
                  <Progress value={progressPercentage} className="h-2" />
                </div>
                
                <div className="text-xs text-muted-foreground ml-2">
                  {Math.floor(currentTime / 60)}:{String(Math.floor(currentTime % 60)).padStart(2, '0')} / 
                  {activeVideo ? `${Math.floor(activeVideo.duration / 60)}:${String(Math.floor(activeVideo.duration % 60)).padStart(2, '0')}` : '0:00'}
                </div>
              </div>
              
              <div className="mt-4 flex space-x-2">
                <Button 
                  variant={activeVideo?.progress?.completed ? "default" : "outline"} 
                  size="sm"
                  onClick={handleMarkComplete}
                  disabled={!activeVideo}
                >
                  <BookOpen className="h-4 w-4 mr-2" />
                  {activeVideo?.progress?.completed ? "Completed" : "Mark Complete"}
                </Button>
                
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => {
                    // Navigate to analytics page
                    router.push(`/analytics/${playlistId}`);
                  }}
                >
                  <BarChart3 className="h-4 w-4 mr-2" />
                  Analytics
                </Button>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle>{activeVideo?.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">{activeVideo?.description}</p>
            </CardContent>
          </Card>
        </div>
        
        {/* Sidebar Section */}
        <div className="space-y-6">
          {/* AI Chat Section */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center">
                <Bot className="h-5 w-5 mr-2" />
                AI Tutor
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex space-x-2">
                  <Input
                    placeholder="Ask a question about this video..."
                    value={aiQuery}
                    onChange={(e) => setAiQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && !aiLoading && handleAskAI()}
                  />
                  <Button size="sm" onClick={handleAskAI} disabled={aiLoading}>
                    {aiLoading ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></div> : <Send className="h-4 w-4" />}
                  </Button>
                </div>
                
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {aiResponses.length > 0 ? (
                    aiResponses.map((item, index) => (
                      <div key={index} className="text-sm p-3 bg-secondary rounded">
                        <div className="font-medium text-primary">Q: {item.query}</div>
                        <div className="mt-1">A: {item.response}</div>
                      </div>
                    ))
                  ) : (
                    <p className="text-muted-foreground text-center py-4">Ask a question to get started!</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* Video List */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center">
                <Clock className="h-5 w-5 mr-2" />
                Course Content
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Accordion type="single" collapsible className="w-full">
                {playlist.videos && playlist.videos.length > 0 ? (
                  playlist.videos.map((video, index) => (
                    <AccordionItem value={`video-${index}`} key={video.id}>
                      <AccordionTrigger 
                        className={`text-left ${index === activeVideoIndex ? 'font-semibold' : ''}`}
                        onClick={() => setActiveVideoIndex(index)}
                      >
                        <div className="flex items-center">
                          <span className="mr-2 text-sm">{index + 1}.</span>
                          <span className="truncate max-w-[180px]">{video.title}</span>
                          {video.progress?.completed && (
                            <span className="ml-2 text-green-600 text-xs">(Done)</span>
                          )}
                        </div>
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="text-sm text-muted-foreground mt-2">
                          <p>Duration: {Math.floor(video.duration / 60)}:{String(Math.floor(video.duration % 60)).padStart(2, '0')}</p>
                          {video.progress && (
                            <div className="mt-1">
                              <Progress value={Math.round((video.progress.lastPosition / video.duration) * 100)} className="h-1" />
                            </div>
                          )}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <div className="text-4xl mb-2">📺</div>
                    <p className="font-medium">No videos available</p>
                    <p className="text-sm mt-1">This playlist doesn't have any videos yet.</p>
                  </div>
                )}
              </Accordion>
            </CardContent>
          </Card>
          
          {/* Notes Section */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center">
                <MessageSquare className="h-5 w-5 mr-2" />
                Notes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex space-x-2">
                  <Input
                    placeholder="Add a note at current time..."
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                  />
                  <Button size="sm" onClick={handleAddNote}>Add</Button>
                </div>
                
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {notes.length > 0 ? (
                    notes.map((note, index) => (
                      <Card key={index} className="text-sm p-3">
                        <div className="flex justify-between items-start">
                          <p>{note.noteText}</p>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="h-6 p-1"
                            onClick={() => handleSeekToNote(note.timestampSeconds)}
                          >
                            {Math.floor(note.timestampSeconds / 60)}:{String(Math.floor(note.timestampSeconds % 60)).padStart(2, '0')}
                          </Button>
                        </div>
                      </Card>
                    ))
                  ) : (
                    <p className="text-muted-foreground text-center py-4">No notes yet</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}