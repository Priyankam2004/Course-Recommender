FROM continuumio/miniconda3:latest

WORKDIR /app
RUN mkdir -p data/raw/youtube data/raw/github data/storage data/faiss_index trained_models

# Create conda environment with pre-compiled packages (no gcc needed)
RUN conda create -n recmind python=3.11 -y && \
    conda install -n recmind -c conda-forge -y \
        lightfm numpy scipy scikit-learn pandas \
        pyarrow faiss-cpu joblib && \
    conda clean -afy

# Install pip-only packages into the conda env
COPY requirements.txt .
RUN /opt/conda/envs/recmind/bin/pip install --no-cache-dir \
    fastapi uvicorn pydantic python-dotenv requests \
    onnxruntime tokenizers huggingface-hub

COPY . .
EXPOSE 8000

# Run using the conda environment's Python
CMD ["/opt/conda/envs/recmind/bin/uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
