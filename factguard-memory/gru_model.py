
import torch
import torch.nn as nn


class UserPreferenceGRU(nn.Module):

    def __init__(
        self,
        input_size=32,
        hidden_size=64,
        num_layers=2,
        preference_size=16
    ):
        super().__init__()

        self.gru = nn.GRU(
            input_size=input_size,
            hidden_size=hidden_size,
            num_layers=num_layers,
            batch_first=True
        )

        self.preference_layer = nn.Linear(
            hidden_size,
            preference_size
        )

    def forward(self, x, hidden=None):

        output, hidden = self.gru(x, hidden)

        preference = self.preference_layer(
            output[:, -1, :]
        )

        return preference, hidden


if __name__ == "__main__":

    model = UserPreferenceGRU()

    sample = torch.randn(1, 10, 32)

    preference, hidden = model(sample)

    print("Preference vector shape:", preference.shape)
    print("Hidden state shape:", hidden.shape)

    print("Model parameters:", sum(
        p.numel() for p in model.parameters()
    ))
