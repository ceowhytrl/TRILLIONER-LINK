import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";

export function Polls() {
  const { user } = useAuth();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({
    postId: 0,
    question: "",
    options: ["", ""],
  });

  const utils = trpc.useUtils();
  const { data: recentPolls, isLoading: pollsLoading, isError: pollsError } = trpc.polls.getRecentPolls.useQuery({ limit: 20 });
  const createPollMutation = trpc.polls.createPoll.useMutation({ onSuccess: async () => { await utils.polls.getRecentPolls.invalidate(); toast.success("Poll created."); }, onError: (error) => toast.error(error.message) });
  const votePollMutation = trpc.polls.votePoll.useMutation({ onSuccess: async () => { await utils.polls.getRecentPolls.invalidate(); toast.success("Vote recorded."); }, onError: (error) => toast.error(error.message) });

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const validOptions = formData.options.filter((opt) => opt.trim().length > 0);
      if (validOptions.length < 2) {
        toast.error("Please provide at least 2 options.");
        return;
      }

      await createPollMutation.mutateAsync(
        {
          postId: formData.postId,
          question: formData.question,
          options: validOptions,
        },
        {
          onSuccess: () => {
            setFormData({
              postId: 0,
              question: "",
              options: ["", ""],
            });
            setShowCreateForm(false);
          },
          onError: (error) => {
            toast.error(error.message);
          },
        }
      );
    } catch (error) {
      console.error("Failed to create poll:", error);
    }
  };

  const handleVote = async (optionId: number) => {
    try {
      await votePollMutation.mutateAsync(
        { optionId },
        {
          onSuccess: () => {
            toast.success("Vote recorded.");
          },
          onError: (error) => {
            toast.error(error.message);
          },
        }
      );
    } catch (error) {
      console.error("Failed to vote:", error);
    }
  };

  const handleAddOption = () => {
    if (formData.options.length < 4) {
      setFormData({
        ...formData,
        options: [...formData.options, ""],
      });
    }
  };

  const handleRemoveOption = (index: number) => {
    if (formData.options.length > 2) {
      setFormData({
        ...formData,
        options: formData.options.filter((_, i) => i !== index),
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-background p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">Polls</h1>
          <p className="text-foreground">Create and participate in polls</p>
        </div>

        {/* Create Poll Button */}
        {user && (
          <Button
            onClick={() => setShowCreateForm(!showCreateForm)}
            className="mb-6 bg-gradient-to-r from-[#0866ff] to-[#0866ff] hover:from-[#0866ff] hover:to-[#0866ff]"
          >
            {showCreateForm ? "Cancel" : "Create Poll"}
          </Button>
        )}

        {/* Create Poll Form */}
        {showCreateForm && (
          <Card className="mb-8 p-6 bg-secondary border-border">
            <form onSubmit={handleCreatePoll} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Post ID</label>
                <Input
                  type="number"
                  value={formData.postId}
                  onChange={(e) => setFormData({ ...formData, postId: parseInt(e.target.value) })}
                  placeholder="Enter post ID"
                  className="bg-secondary border-border text-foreground"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Question</label>
                <Input
                  value={formData.question}
                  onChange={(e) => setFormData({ ...formData, question: e.target.value })}
                  placeholder="Enter poll question"
                  className="bg-secondary border-border text-foreground"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Options</label>
                <div className="space-y-2">
                  {formData.options.map((option, index) => (
                    <div key={index} className="flex gap-2">
                      <Input
                        value={option}
                        onChange={(e) => {
                          const newOptions = [...formData.options];
                          newOptions[index] = e.target.value;
                          setFormData({ ...formData, options: newOptions });
                        }}
                        placeholder={`Option ${index + 1}`}
                        className="bg-secondary border-border text-foreground flex-1"
                      />
                      {formData.options.length > 2 && (
                        <Button
                          type="button"
                          onClick={() => handleRemoveOption(index)}
                          className="bg-red-600 hover:bg-red-700"
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
                {formData.options.length < 4 && (
                  <Button
                    type="button"
                    onClick={handleAddOption}
                    className="mt-2 bg-secondary hover:bg-accent"
                  >
                    Add Option
                  </Button>
                )}
              </div>
              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-[#0866ff] to-[#0866ff]"
                disabled={createPollMutation.isPending}
              >
                {createPollMutation.isPending ? "Creating..." : "Create Poll"}
              </Button>
            </form>
          </Card>
        )}

        <section className="mb-8 space-y-4">
          <div><h2 className="text-2xl font-bold text-foreground">Recent polls</h2><p className="text-sm text-foreground">Share your opinion and see live vote totals from the community.</p></div>
          {pollsLoading ? <div className="grid gap-4 md:grid-cols-2">{[1, 2].map((item) => <Card key={item} className="h-48 animate-pulse border-border bg-secondary" />)}</div> : pollsError ? <Card className="border-rose-300/30 bg-rose-500/10 p-6 text-rose-700 dark:text-rose-100">Polls are temporarily unavailable. Please try again shortly.</Card> : recentPolls?.length ? <div className="grid gap-4 md:grid-cols-2">{recentPolls.map((poll) => { const totalVotes = poll.options.reduce((sum, option) => sum + option.votes, 0); const expired = poll.expiresAt ? new Date(poll.expiresAt).getTime() <= Date.now() : false; return <Card key={poll.id} className="border-border bg-secondary p-5"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-foreground">{poll.question}</h3><p className="mt-1 text-xs text-foreground">{totalVotes} vote{totalVotes === 1 ? "" : "s"}{expired ? " · Closed" : ""}</p></div>{expired && <span className="rounded-full bg-secondary px-2 py-1 text-[10px] uppercase tracking-wider text-foreground">Closed</span>}</div><div className="mt-4 space-y-2">{poll.options.map((option) => { const percentage = totalVotes ? Math.round((option.votes / totalVotes) * 100) : 0; return <button key={option.id} type="button" disabled={expired || votePollMutation.isPending} onClick={() => void handleVote(option.id)} className="relative w-full overflow-hidden rounded-lg border border-border bg-secondary px-3 py-2 text-left text-sm text-foreground hover:border-border disabled:cursor-not-allowed disabled:opacity-60"><span className="absolute inset-y-0 left-0 bg-secondary" style={{ width: `${percentage}%` }} /><span className="relative flex justify-between gap-3"><span>{option.text}</span><span className="text-[#3ea6ff]">{percentage}%</span></span></button>; })}</div></Card>; })}</div> : <Card className="border-border bg-secondary p-8 text-center"><p className="text-foreground">No polls have been created yet.</p><p className="mt-2 text-sm text-muted-foreground">Create a poll from a post to start a conversation.</p></Card>}
        </section>

        {/* Info */}
        <Card className="p-6 bg-secondary border-border">
          <h2 className="text-2xl font-bold text-foreground mb-4">About Polls</h2>
          <div className="space-y-3 text-foreground">
            <p>
              <strong>Create Polls:</strong> Add polls to your posts to gather opinions from your audience.
            </p>
            <p>
              <strong>Vote:</strong> Participate in polls created by others by selecting your preferred option.
            </p>
            <p>
              <strong>Options:</strong> Each poll can have 2-4 options for voting.
            </p>
            <p>
              <strong>Real-time Results:</strong> See vote counts and percentages as people participate.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
