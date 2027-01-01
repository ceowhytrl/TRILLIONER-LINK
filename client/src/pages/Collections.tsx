import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";

export function Collections() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    isPublic: false,
  });

  const { data: userCollections, isLoading: loadingCollections } = trpc.collections.getUserCollections.useQuery(
    { userId: user?.id || 0 },
    { enabled: !!user }
  );

  const utils = trpc.useUtils();
  const createCollectionMutation = trpc.collections.createCollection.useMutation({ onSuccess: async () => { await utils.collections.getUserCollections.invalidate(); toast.success("Collection created."); }, onError: () => toast.error("Could not create the collection. Please try again.") });

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createCollectionMutation.mutateAsync(formData);
      setFormData({ name: "", description: "", isPublic: false });
      setShowCreateForm(false);
    } catch (error) {
      console.error("Failed to create collection:", error);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-background p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">Collections</h1>
          <p className="text-foreground">Save and organize your favorite content</p>
        </div>

        {/* Create Collection Button */}
        {user && (
          <Button
            onClick={() => setShowCreateForm(!showCreateForm)}
            className="mb-6 bg-gradient-to-r from-[#0866ff] to-[#0866ff] hover:from-[#0866ff] hover:to-[#0866ff]"
          >
            {showCreateForm ? "Cancel" : "Create Collection"}
          </Button>
        )}

        {/* Create Collection Form */}
        {showCreateForm && (
          <Card className="mb-8 p-6 bg-secondary border-border">
            <form onSubmit={handleCreateCollection} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Collection Name</label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter collection name"
                  className="bg-secondary border-border text-foreground"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Enter collection description"
                  className="w-full bg-secondary border border-border text-foreground rounded p-2"
                  rows={3}
                />
              </div>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  checked={formData.isPublic}
                  onChange={(e) => setFormData({ ...formData, isPublic: e.target.checked })}
                  className="mr-2"
                />
                <label className="text-foreground">Make Public</label>
              </div>
              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-[#0866ff] to-[#0866ff]"
                disabled={createCollectionMutation.isPending}
              >
                {createCollectionMutation.isPending ? "Creating..." : "Create Collection"}
              </Button>
            </form>
          </Card>
        )}

        {/* User Collections */}
        {user && (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Your Collections</h2>
            {loadingCollections ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((item) => <Card key={item} className="h-32 animate-pulse border-border bg-secondary" />)}</div>
            ) : userCollections && userCollections.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {userCollections.map((collection) => (
                  <Card
                    key={collection.id}
                    className="p-4 bg-secondary border-border hover:border-border transition-colors cursor-pointer"
                  >
                    <h3 className="text-lg font-bold text-foreground mb-2">{collection.name}</h3>
                    <p className="text-foreground text-sm mb-3">{collection.description}</p>
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-foreground">
                        {collection.isPublic ? "🌐 Public" : "🔒 Private"}
                      </span>
                      <Button size="sm" onClick={() => setLocation(`/collection/${collection.id}`)} className="bg-[#0866ff] hover:bg-[#0866ff]">
                        View
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="border-border bg-secondary p-8 text-center"><p className="text-foreground">You haven't created any collections yet.</p><p className="mt-2 text-sm text-muted-foreground">Create a private or public space to organize saved content.</p></Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
